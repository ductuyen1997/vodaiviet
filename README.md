# Võ Đài Việt

Game đối kháng 3D 1 chọi 1, lấy cảm hứng từ Virtua Fighter 2. Three.js + TypeScript.

    npm install
    npm run dev      # chơi thử, mở địa chỉ hiện ra
    npm test         # kiểm thử logic trận đấu
    npm run build    # đóng gói vào dist/

- `src/sim/moves.ts`: số liệu từng đòn (tốc độ, sát thương, tầm). Chỉnh cân bằng ở đây.
- `src/sim/ride.ts`: đường chạy của xe trong tuyệt chiêu Gọi Exciter (hình xe ở `src/render/bike.ts`).
- `src/render/belt.ts`, `src/render/bolts.ts`: dây đai mềm và tia điện của Thầy Bảy.
- `src/render/robot.ts`: bàn phím cơ, màn hình gõ mật mã và robot cầm súng của Anh IT.
- `src/render/rope.ts`: sợi dây xiếc của Cô Mây.
- `src/render/cot.ts`: chiếc võng có bánh xe, gậy tre và quạt nan của Thầy Ông Nội.
- `src/sim/chars.ts`: danh sách nhân vật và bộ đòn của từng người.
- `src/sim/sim.ts`: luật trận đấu, 60 bước/giây, không phụ thuộc đồ họa.
- `src/sim/ai.ts`: máy đối thủ và ba mức độ khó.
- `src/lines.json`: lời thoại từng nhân vật. Giọng thu bằng model VieNeu-TTS v3 Turbo (Apache 2.0). Sửa xong thì thu lại bằng `tools/voice.py`, cách cài ghi ở đầu tệp, chỉ chạy trên macOS; `src/voice.ts` quyết định lúc nào nói câu nào.
- `src/sim/exact.ts`: sin, cos… tự viết để mọi trình duyệt tính ra đúng một kết quả. Trong `src/sim` (trừ `ai.ts`) không dùng `Math.sin`, `Math.random`…
- `src/touch.ts`, `src/stick.ts`: cần hướng và nút bấm cảm ứng cho điện thoại. Biểu tượng và khai báo cài lên màn hình chính nằm ở `public/`.
- `src/net/rollback.ts`: đấu qua mạng, đoán phím đối thủ rồi tua lại khi đoán sai; `src/net/online.ts`: nối hai trình duyệt.
- `server/lobby.ts`: sảnh ghép cặp; `server/worker.ts`: bản chạy trên Cloudflare; `server/dev.ts`: bản chạy kèm `npm run dev`.
- `src/score.ts`: bản nhạc nền (trống và tiếng hô) viết bằng chữ; `src/music.ts` là tiếng từng loại trống.
- `src/render/poses.ts`: tư thế từng đòn, viết theo vị trí tay chân.
- `src/render/`: nhân vật, võ đài, camera, hiệu ứng.

## Chơi online

Thử trên một máy: `npm run dev`, mở hai cửa sổ trình duyệt cạnh nhau, cả hai chọn "Chơi online". Đừng để hai thẻ trong cùng một cửa sổ, vì thẻ bị che sẽ đứng lại.

Đưa lên mạng (cần tài khoản Cloudflare, gói miễn phí, và Node 22.19 trở lên):

    cd server
    npx wrangler login
    npx wrangler deploy     # in ra địa chỉ https://vodaiviet-lobby.<tên>.workers.dev

Sau đó vào GitHub → Settings → Secrets and variables → Actions → Variables, thêm `LOBBY_URL` là địa chỉ trên nhưng bắt đầu bằng `wss://`, rồi chạy lại workflow Deploy. Trang nào được phép kết nối thì khai ở `ORIGINS` trong `server/wrangler.toml`.
