import { test } from 'node:test';
import assert from 'node:assert/strict';
import { imageMime } from '../src/lib/imageType.js';
import { productCreate } from '../src/schemas/product.js';

const pad = (bytes) => Buffer.concat([Buffer.from(bytes), Buffer.alloc(16)]);

test('reconoce JPEG, PNG y WebP por sus bytes', () => {
  assert.equal(imageMime(pad([0xff, 0xd8, 0xff, 0xe0])), 'image/jpeg');
  assert.equal(imageMime(pad([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), 'image/png');
  assert.equal(imageMime(Buffer.from('RIFF\0\0\0\0WEBPVP8 ', 'latin1')), 'image/webp');
});

test('rechaza lo que no es una foto, aunque se presente como tal', () => {
  assert.equal(imageMime(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>')), null);
  assert.equal(imageMime(Buffer.from('<html><script>alert(1)</script></html>')), null);
  assert.equal(imageMime(Buffer.alloc(0)), null);
});

test('la foto de un producto puede ser una imagen subida', () => {
  const valid = (imageUrl) => productCreate.shape.imageUrl.safeParse(imageUrl).success;
  assert.equal(valid('/api/images/12'), true);
  assert.equal(valid('https://api.example.com/api/images/12'), true);
  assert.equal(valid('/fotos/iphone.webp'), true);
  assert.equal(valid('C:\\Users\\agust\\fotos'), false);
  assert.equal(valid('/api/images/12/../../secreto'), false);
});
