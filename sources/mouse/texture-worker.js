const { texture } = await import(
  new URL(import.meta.url).searchParams.get("variant") === "product"
    ? "./product/texture.js"
    : "./vertices/texture.js"
);
const image = texture();
postMessage(image, [image.pixels.buffer, image.colors.buffer]);
