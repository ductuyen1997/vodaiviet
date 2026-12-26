# Võ Đài Việt

Game đối kháng 3D 1 chọi 1, lấy cảm hứng từ Virtua Fighter 2. Three.js + TypeScript.

    npm install
    npm run dev      # chơi thử, mở địa chỉ hiện ra
    npm test         # kiểm thử logic trận đấu
    npm run build    # đóng gói vào dist/

- `src/sim/moves.ts`: số liệu từng đòn (tốc độ, sát thương, tầm). Chỉnh cân bằng ở đây.
- `src/sim/ride.ts`: đường chạy của xe trong tuyệt chiêu Gọi Exciter (hình xe ở `src/render/bike.ts`).
- `src/render/belt.ts`, `src/render/bolts.ts`, `src/render/cable.ts`, `src/render/orb.ts`: dây đai mềm, tia điện, cầu điện, nắp hầm và dây điện dưới sàn của Thầy Bảy.
- `src/render/robot.ts`: bàn phím cơ, màn hình gõ mật mã và robot cầm súng của Anh IT.
- `src/wake.ts`: giữ máy phát tiếng luôn sống trên iPhone (mở khi nhấc ngón tay, dựng lại khi bị cuộc gọi hay Siri làm kẹt).
- `src/render/horse.ts`: ngựa chiến của Tướng Quân (thân uốn được ở cổ, bốn chân tự tìm chỗ đặt vó, tư thế theo đòn); `src/render/general.ts`: đại đao, giáp, mũ trụ.
- `src/render/lasso.ts`: phần đuôi sợi dây đu khi Cô Mây quấn đối thủ (nối liền với `rope.ts`) và chùm sao chóng mặt.
- `src/render/court.ts`: ba toong, hèo, thẻ lệnh, áo gấm trong phiên tòa của Ông Hội Đồng. Chủ tọa luôn ở phía bắc đài (z âm); Pháp trường và Cung điện dùng luôn vị quan, vị vua ngồi sẵn ở đó, Sân đình thì phán quan bước lên đài.
- `src/render/places.ts`: danh sách sân đấu; `stage.ts` là khung chung và Sân đình, `scaffold.ts` là Pháp trường, `palace.ts` là Cung điện triều đình.
- `src/render/rope.ts`: sợi dây xiếc của Cô Mây.
- `src/faces/`: ảnh chân dung trên thẻ chọn nhân vật, chụp từ mô hình trong game; đổi tạo hình thì chụp lại.
- `src/render/visage.ts`: nét mặt riêng của từng nhân vật (hàm, mũi, mắt, lông mày, môi, sẹo...).
- `src/render/anatomy.ts`: nặn cơ bắp, xương, nếp vải lên lưới thân thể và hình dạng lúc gập khớp.
- `src/render/lag.ts`: chiêu DDoS của Anh IT: màn hình mã, luồng gói tin và bảng "Mất kết nối".
- `src/render/coffee.ts`: ly cà phê nóng của Anh IT; vết bẩn trên áo đối thủ vẽ trong `rig.ts`.
- `src/render/cot.ts`: chiếc võng có bánh xe, gậy tre và quạt nan của Thầy Ông Nội.
- `src/sim/chars.ts`: danh sách nhân vật và bộ đòn của từng người.
- `src/sim/sim.ts`: luật trận đấu, 60 bước/giây, không phụ thuộc đồ họa.
- `src/sim/ai.ts`: máy đối thủ và ba mức độ khó.
- `src/lines.json`: lời thoại từng nhân vật. Giọng thu bằng model VieNeu-TTS v3 Turbo (Apache 2.0). Sửa xong thì thu lại bằng `tools/voice.py`, cách cài ghi ở đầu tệp, chỉ chạy trên macOS; `src/voice.ts` quyết định lúc nào nói câu nào.
- `src/sim/exact.ts`: sin, cos… tự viết để mọi trình duyệt tính ra đúng một kết quả. Trong `src/sim` (trừ `ai.ts`) không dùng `Math.sin`, `Math.random`…
- `src/touch.ts`, `src/stick.ts`: cần hướng và nút bấm cảm ứng cho điện thoại; nút Thiền bấm hộ ↓ ↓ giữ. Biểu tượng và khai báo cài lên màn hình chính nằm ở `public/`.
- `src/net/rollback.ts`: đấu qua mạng, đoán phím đối thủ rồi tua lại khi đoán sai; `src/net/online.ts`: nối hai trình duyệt.
- `server/cup.ts`: luật giải đấu 4 và 8 người; `src/bracket.ts`: vẽ nhánh đấu; `src/name.ts`: làm sạch tên người chơi.
- `server/lobby.ts`: sảnh ghép cặp; `server/worker.ts`: bản chạy trên Cloudflare; `server/dev.ts`: bản chạy kèm `npm run dev`.
- `src/score.ts`: bản nhạc nền (trống và tiếng hô) viết bằng chữ; `src/music.ts` là tiếng từng loại trống.
- `src/render/poses.ts`: tư thế từng đòn, viết theo vị trí tay chân.
- `src/render/`: nhân vật, võ đài, camera, hiệu ứng.

Chiêu mạnh nhất (P+K+G) cần đầy thanh năng lượng: ngồi thiền (↓ ↓ rồi giữ) tích nhanh nhất, trúng đòn được nhiều hơn đánh trúng, đấm đá vào không khí được một ít, còn thừa thì giữ sang hiệp sau. Luyện tập thì luôn đầy. Khi tung được chiêu, quanh người võ sĩ có hào quang xanh (`src/render/aura.ts`). Chỉnh mức tích ở `POWER` và `ZEN` trong `src/sim/sim.ts`.

## Chơi online

Thử trên một máy: `npm run dev`, mở hai cửa sổ trình duyệt cạnh nhau, cả hai chọn "Chơi online". Đừng để hai thẻ trong cùng một cửa sổ, vì thẻ bị che sẽ đứng lại.

Vào "Chơi online" thì đặt tên trước; đối thủ thấy tên này trong trận và trên nhánh đấu.

**Giải đấu** 4 hoặc 8 người, thua một trận là dừng: một người lập giải rồi gửi mã hoặc đường dẫn, mỗi người vào ngồi một ô. Đủ người thì tự bắt đầu, chủ giải cũng có thể bắt đầu sớm (ô trống thì người kia được vào thẳng). Ai trong giải cũng thấy cùng một nhánh đấu, người đã thua ở lại xem được. Tải lại trang thì về đúng ô; vắng khoảng một phút khi tới trận, hoặc tự rời giải, là bị xử thua. Các mốc thời gian nằm ở `CUP` trong `server/cup.ts`.

Đưa lên mạng (cần tài khoản Cloudflare, gói miễn phí, và Node 22.19 trở lên):

    cd server
    npx wrangler login
    npx wrangler deploy     # in ra địa chỉ https://vodaiviet-lobby.<tên>.workers.dev

Mỗi lần sửa gì trong `server/` thì chạy lại `npx wrangler deploy` trước khi đẩy trang game lên.

Lần đầu thì vào GitHub → Settings → Secrets and variables → Actions → Variables, thêm `LOBBY_URL` là địa chỉ trên nhưng bắt đầu bằng `wss://`, rồi chạy lại workflow Deploy. Trang nào được phép kết nối thì khai ở `ORIGINS` trong `server/wrangler.toml`.
