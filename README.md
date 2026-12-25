# Võ Đài Việt

Game đối kháng 3D 1 chọi 1, lấy cảm hứng từ Virtua Fighter 2. Three.js + TypeScript.

    npm install
    npm run dev      # chơi thử, mở địa chỉ hiện ra
    npm test         # kiểm thử logic trận đấu
    npm run build    # đóng gói vào dist/

- `src/sim/moves.ts`: số liệu từng đòn (tốc độ, sát thương, tầm). Chỉnh cân bằng ở đây.
- `src/sim/ride.ts`: đường chạy của xe trong tuyệt chiêu Gọi Exciter (hình xe ở `src/render/bike.ts`).
- `src/render/belt.ts`, `src/render/bolts.ts`: dây đai mềm và tia điện của Thầy Bảy.
- `src/render/cot.ts`: chiếc võng có bánh xe, gậy tre và quạt nan của Thầy Ông Nội.
- `src/sim/chars.ts`: danh sách nhân vật và bộ đòn của từng người.
- `src/sim/sim.ts`: luật trận đấu, 60 bước/giây, không phụ thuộc đồ họa.
- `src/sim/ai.ts`: máy đối thủ và ba mức độ khó.
- `src/lines.json`: lời thoại từng nhân vật. Giọng thu bằng model VieNeu-TTS v3 Turbo (Apache 2.0). Sửa xong thì thu lại bằng `tools/voice.py`, cách cài ghi ở đầu tệp, chỉ chạy trên macOS; `src/voice.ts` quyết định lúc nào nói câu nào.
- `src/score.ts`: bản nhạc nền (trống và tiếng hô) viết bằng chữ; `src/music.ts` là tiếng từng loại trống.
- `src/render/poses.ts`: tư thế từng đòn, viết theo vị trí tay chân.
- `src/render/`: nhân vật, võ đài, camera, hiệu ứng.
