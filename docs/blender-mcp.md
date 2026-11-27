# MCP for Blender

Project sử dụng [MCP for Blender](https://github.com/ahujasid/mcp-for-blender).

- Codex đọc server `blender` từ `.codex/config.toml`.
- Client hỗ trợ `.mcp.json` đọc cấu hình tại thư mục gốc.
- Cả hai chạy `uvx mcp-for-blender`; `PYTHONUTF8=1` tránh lỗi mã hóa trên Windows.

## Sử dụng

1. Mở Blender. Addon **MCP for Blender** đã được cài và bật trên Blender 5.3 của máy hiện tại.
2. Trong 3D Viewport, nhấn `N`, mở tab **MCP for Blender** và kiểm tra server đang chạy. Nhấn **Start MCP Server** nếu cần.
3. Khởi động lại Codex, mở project này và yêu cầu đọc scene Blender.

Kết nối mặc định là `localhost:9876`. Chỉ dùng một MCP client với Blender tại một thời điểm.

## Cài trên máy khác

Cài Blender và [uv](https://docs.astral.sh/uv/getting-started/installation/), sau đó chạy:

```powershell
$env:PYTHONUTF8 = '1'
uvx mcp-for-blender install-addon
```

Trong Blender, vào **Edit → Preferences → Add-ons** và bật **MCP for Blender**.
Nếu Codex không tìm thấy `uvx`, lấy đường dẫn bằng `Get-Command uvx` rồi thay `command` trong cấu hình máy đó.

## Kiểm tra

```powershell
codex mcp get blender --json
```

Server phải có `enabled: true`. Việc liệt kê MCP tools thành công chưa xác nhận kết nối scene; Blender cần mở và addon server cần chạy để thực hiện lệnh.
