# Võ Đài Việt

Game đối kháng 3D 1 chọi 1, lấy cảm hứng từ Virtua Fighter 2. Three.js + TypeScript.

    npm install
    npm run dev      # chơi thử, mở địa chỉ hiện ra
    npm test         # kiểm thử logic trận đấu
    npm run build    # đóng gói vào dist/

- `src/sim/moves.ts`: số liệu từng đòn (tốc độ, sát thương, tầm). Chỉnh cân bằng ở đây.
- `src/sim/ride.ts`: đường chạy của xe trong tuyệt chiêu Gọi Exciter (hình xe ở `src/render/bike.ts`).
- `src/render/belt.ts`, `src/render/bolts.ts`: dây đai mềm và tia điện của Thầy Bảy.
- `src/sim/chars.ts`: danh sách nhân vật và bộ đòn của từng người.
- `src/sim/sim.ts`: luật trận đấu, 60 bước/giây, không phụ thuộc đồ họa.
- `src/sim/ai.ts`: máy đối thủ và ba mức độ khó.
- `src/score.ts`: bản nhạc nền (trống và tiếng hô) viết bằng chữ; `src/music.ts` là tiếng từng loại trống.
- `src/render/poses.ts`: tư thế từng đòn, viết theo vị trí tay chân.
- `src/render/`: nhân vật, võ đài, camera, hiệu ứng.
