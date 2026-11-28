import assert from 'node:assert/strict';
import test from 'node:test';
import type { TestContext } from 'node:test';
import {
  createInitialSave, importSaveGame, loadSaveGame, parseImportedSave, persistSaveGame,
  resetSaveGame, restorePreviousSave,
} from '../persistence/saveManager';
import { SAVE_CONFLICT, SAVE_UNAVAILABLE } from '../persistence/saveStorage';

const now = 1_700_000_000_000;

function fakeLocalStorage(t: TestContext, initial?: string) {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  let stored = initial ?? null;
  let fail = false;
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: () => stored,
      setItem: (_key: string, data: string) => {
        if (fail) throw new DOMException('Test quota', 'QuotaExceededError');
        stored = data;
      },
    },
  });
  t.after(() => {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  });
  return {
    read: () => stored,
    replace: (raw: string | null) => { stored = raw; },
    fail: (value: boolean) => { fail = value; },
  };
}

test('import rejects unsupported versions and invalid data before migration can sanitize it', () => {
  const invalidChanges = [
    (save: ReturnType<typeof createInitialSave>) => { save.metadata.saveVersion = 999; },
    (save: ReturnType<typeof createInitialSave>) => { save.metadata.saveVersion = 3.5; },
    (save: ReturnType<typeof createInitialSave>) => { save.player.exp = -20; },
    (save: ReturnType<typeof createInitialSave>) => { save.magic.equippedSpells[0] = 'toString'; },
    (save: ReturnType<typeof createInitialSave>) => { save.inventory.pinnacleKeys = -1; },
    (save: ReturnType<typeof createInitialSave>) => { save.inventory.items.push(save.inventory.items[0]); },
    (save: ReturnType<typeof createInitialSave>) => { save.inventory.equipped.staff = save.inventory.equipped.robe; },
  ];
  for (const alter of invalidChanges) {
    const save = createInitialSave(now);
    alter(save);
    assert.equal(parseImportedSave(JSON.stringify(save)).save, null);
  }
  assert.equal(parseImportedSave('{"broken":').save, null);
  const legacy = createInitialSave(now, 'water');
  legacy.metadata.saveVersion = 2;
  legacy.progression.unlockedAreas = ['origin_plains', 'eclipse_sanctum'];
  const accepted = parseImportedSave(JSON.stringify(legacy)).save;
  assert.equal(accepted?.metadata.saveVersion, 4);
  assert.equal(accepted?.player.starterElement, 'water');
  assert.deepEqual(accepted?.progression.unlockedAreas, ['origin_plains', 'light_sanctuary', 'dark_realm']);
});

test('a failed write preserves the saved copy, and a successful import is reversible', async (t) => {
  const original = createInitialSave(now, 'water');
  const storage = fakeLocalStorage(t, JSON.stringify(original));
  const opened = await loadSaveGame();
  const replacement = createInitialSave(now, 'lightning');

  storage.fail(true);
  assert.equal((await persistSaveGame(replacement))?.error, SAVE_UNAVAILABLE);
  assert.equal((await importSaveGame(JSON.stringify(replacement), opened.save)).error, SAVE_UNAVAILABLE);
  assert.equal(storage.read(), JSON.stringify(original));

  storage.fail(false);
  const imported = await importSaveGame(JSON.stringify(replacement), opened.save);
  assert.equal(imported.save?.player.starterElement, 'lightning');
  assert.equal((await loadSaveGame()).save.player.starterElement, 'lightning');
  const restored = await restorePreviousSave(imported.save!);
  assert.equal(restored.save?.player.starterElement, 'water');
  assert.equal((await loadSaveGame()).save.player.starterElement, 'water');
});

test('a stale session cannot overwrite newer progress, and a future local save stays protected', async (t) => {
  const original = createInitialSave(now);
  const storage = fakeLocalStorage(t, JSON.stringify(original));
  await loadSaveGame();
  const newer = createInitialSave(now + 3000, 'water');
  storage.replace(JSON.stringify(newer));
  assert.equal((await persistSaveGame(original))?.error, SAVE_CONFLICT);
  assert.equal(storage.read(), JSON.stringify(newer));

  newer.metadata.saveVersion = 999;
  storage.replace(JSON.stringify(newer));
  const loaded = await loadSaveGame();
  assert.equal(loaded.blocked?.canReset, false);
  assert.equal((await resetSaveGame()).save, undefined);
  assert.equal(storage.read(), JSON.stringify(newer));
});

test('a save with corrupt progress is blocked until the raw copy and new save can be committed', async (t) => {
  const corrupt = createInitialSave(now);
  corrupt.player.exp = -20;
  const storage = fakeLocalStorage(t, JSON.stringify(corrupt));
  const loaded = await loadSaveGame();
  assert.equal(loaded.blocked?.canReset, true);
  assert.deepEqual(loaded.blocked?.raw, corrupt);

  storage.fail(true);
  assert.equal((await resetSaveGame()).error, SAVE_UNAVAILABLE);
  assert.equal(storage.read(), JSON.stringify(corrupt));

  storage.fail(false);
  assert.ok((await resetSaveGame()).save);
  assert.deepEqual(JSON.parse(storage.read()!).copies.corrupt, corrupt);
  assert.equal((await loadSaveGame()).isExisting, true);
});

test('a missing primary is restored from a valid existing backup', async (t) => {
  const previous = createInitialSave(now, 'water');
  fakeLocalStorage(t, JSON.stringify({ storageFormat: 'elemental-saga-copies', copies: { previous } }));
  const recovered = await loadSaveGame();
  assert.equal(recovered.recoveredFromBackup, true);
  assert.equal(recovered.save.player.starterElement, 'water');
  assert.equal((await loadSaveGame()).recoveredFromBackup, undefined);
});

test('offline reporting waits for the commit and a failed claim remains available', async (t) => {
  const original = createInitialSave(now);
  const storage = fakeLocalStorage(t, JSON.stringify(original));
  const claim = (save: typeof original, at: number) => {
    const amount = 123;
    if (at - save.idle.lastLogoutAt < 60_000) return null;
    return { save: { ...save, player: { ...save.player, essence: save.player.essence + amount } }, report: amount };
  };
  storage.fail(true);
  const failed = await loadSaveGame(claim);
  assert.equal(failed.report, undefined);
  assert.equal(failed.save.player.essence, original.player.essence);
  assert.equal(failed.error, SAVE_UNAVAILABLE);

  storage.fail(false);
  await persistSaveGame(failed.save);
  const committed = await loadSaveGame(claim);
  assert.equal(committed.report, 123);
  assert.equal(committed.save.player.essence, original.player.essence + 123);
  assert.equal((await loadSaveGame(claim)).report, undefined);
});
