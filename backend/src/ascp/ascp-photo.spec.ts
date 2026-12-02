import { NOM_PHOTO } from './ascp-photo.multer';

describe('nom de fichier d’une photo', () => {
  it('accepte le nom attribué à l’envoi', () => {
    expect(NOM_PHOTO.test('3f2b8c1a-9d4e-4f6a-b1c2-7e8d9a0b1c2d.jpg')).toBe(
      true,
    );
  });

  it.each([
    '../../.env',
    '..%2F..%2Fetc%2Fpasswd',
    '3f2b8c1a-9d4e-4f6a-b1c2-7e8d9a0b1c2d.jpg/../x',
    'photo.jpg',
    '3f2b8c1a-9d4e-4f6a-b1c2-7e8d9a0b1c2d.svg',
  ])('refuse %s', (nom) => {
    expect(NOM_PHOTO.test(nom)).toBe(false);
  });
});
