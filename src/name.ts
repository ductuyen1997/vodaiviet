/** Làm sạch tên người chơi; máy chủ và trình duyệt cùng dùng. Trả về chuỗi rỗng nếu không còn gì đọc được. */
export const NAME_MAX = 18;
export function cleanName(s: unknown): string {
  if (typeof s !== 'string') return '';
  // ghép dấu tiếng Việt lại cho gọn, bỏ ký tự ẩn và dấu chồng chất
  const t = s.slice(0, 200).normalize('NFC').replace(/[\s\p{Z}]+/gu, ' ').replace(/\p{C}/gu, '').replace(/(\p{M})\p{M}+/gu, '$1').trim();
  return /[\p{L}\p{N}]/u.test(t) ? [...t].slice(0, NAME_MAX).join('').trim() : '';
}
