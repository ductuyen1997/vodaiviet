/** Test đấu hàng trăm trận chạy một mạch, không nhường lượt. Quá 60 giây như vậy thì Vitest tưởng mất liên lạc ("Timeout calling onTaskUpdate")
 * và báo hỏng dù mọi test đều qua; máy của GitHub Actions chậm nên hay dính. Xong mỗi test thì nghỉ một nhịp để nó kịp trả lời. */
import { afterEach } from 'vitest';

afterEach(() => new Promise<void>(r => { setTimeout(r, 0); }));
