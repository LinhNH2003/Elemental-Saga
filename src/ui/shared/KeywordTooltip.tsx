import React, { useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

const GLOSSARY = {
  'Phá Thế': 'Giảm thanh Định Lực của địch. Khi thanh cạn, mục tiêu bị ngắt chiêu và bước vào trạng thái Suy Yếu.',
  'Suy Yếu': 'Mục tiêu bị vỡ Định Lực tạm mất khả năng hành động và nhận thêm sát thương.',
  'Tĩnh Tâm': 'Thời gian nghỉ vượt mốc 8 giờ tạo buff ngắn hạn giúp nhận thêm kinh nghiệm và Cổ Ngữ.',
  'Ấn Ký Hầm Ngục': 'Thêm luật và thử thách vào lượt leo Tháp để tăng phần thưởng.',
  'Từ Ngữ Cổ Ngữ': 'Ghép hai Cổ Ngữ tương thích trên cùng món đồ để kích hoạt hiệu ứng kết hợp.',
  'Tôi Luyện': 'Dùng bí kíp để lăn một thuộc tính từ nhóm chỉ số đã chọn. Mỗi món có số lượt giới hạn.',
  'Tam Nguyên Tố': 'Dùng nguyên tố thứ ba tương thích lên mục tiêu đang mang hai ấn để kích hoạt phản ứng mạnh hơn.',
  'Bảo Hiểm Pity': 'Các lượt mở rương liên tiếp không đạt phẩm chất mục tiêu sẽ đưa bạn gần hơn đến lượt nhận đồ bảo đảm.',
};

export function KeywordTooltip({ keyword }: { keyword: keyof typeof GLOSSARY }) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ left: 0, top: 0 });
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();
  function show() {
    const rect = button.current?.getBoundingClientRect();
    if (!rect) return;
    setPosition({ left: Math.max(8, Math.min(rect.left, window.innerWidth - 248)),
      top: rect.bottom + 88 < window.innerHeight ? rect.bottom + 5 : Math.max(8, rect.top - 82) });
    setOpen(true);
  }
  return (
    <span className="inline-block">
      <button ref={button} type="button" aria-describedby={open ? id : undefined}
        className="cursor-help underline decoration-dashed underline-offset-4 focus-visible:outline-2 focus-visible:outline-[#e6b85c]"
        onPointerEnter={(event) => { if (event.pointerType === 'mouse') show(); }}
        onPointerLeave={(event) => { if (event.pointerType === 'mouse') setOpen(false); }}
        onFocus={show} onBlur={() => setOpen(false)}
        onClick={show} onKeyDown={(event) => { if (event.key === 'Escape') setOpen(false); }}>
        {keyword}
      </button>
      {open && createPortal(<span id={id} role="tooltip" style={position}
        className="pointer-events-none fixed z-[80] w-60 max-w-[calc(100vw-16px)] rounded-lg border border-[#c8a258]/70 bg-[#101726] p-2 text-left text-xs font-normal leading-relaxed text-[#f4efe4] shadow-xl">
        {GLOSSARY[keyword]}
      </span>, document.body)}
    </span>
  );
}
