// Plain repeatable random numbers, for anything placed by position. No renderer in here.
export const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) };
