// Bytes to base64 text and back, used for the encrypted Cycle data.
export const toB64 = (bytes) => btoa(Array.from(new Uint8Array(bytes), (b) => String.fromCharCode(b)).join(""));
export const fromB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
