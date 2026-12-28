// Uploads an image (URL or base64) to ImgBB and returns its permanent link.
export async function uploadImage(image) {
  const r = await fetch(`https://api.imgbb.com/1/upload?key=${process.env.IMGBB_API_KEY}`, { method: "POST", body: new URLSearchParams({ image }) });
  const json = await r.json();
  if (!json.success) throw new Error(json.error?.message || "Image upload failed");
  return json.data.url;
}
