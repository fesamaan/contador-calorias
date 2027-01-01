"use client";
import { useEffect, useState } from "react";

const KEY = "foto";
const EVENT = "foto";
const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };

/** A foto fica só neste aparelho: não vai para o servidor. */
export function usePhoto() {
  const [photo, setPhoto] = useState<string | null>(null);
  useEffect(() => {
    const sync = () => setPhoto(read());
    sync(); window.addEventListener(EVENT, sync);
    return () => window.removeEventListener(EVENT, sync);
  }, []);
  return photo;
}
export function removePhoto() { localStorage.removeItem(KEY); window.dispatchEvent(new Event(EVENT)); }

async function savePhoto(file: File) {
  const img = await createImageBitmap(file).catch(() => { throw new Error("Não consegui abrir essa imagem. Tente uma foto JPG ou PNG."); });
  const side = Math.min(img.width, img.height), canvas = document.createElement("canvas");
  canvas.width = canvas.height = 320;
  // Em foto em pé, o rosto costuma estar acima do meio.
  canvas.getContext("2d")!.drawImage(img, (img.width - side) / 2, (img.height - side) * 0.3, side, side, 0, 0, 320, 320);
  img.close();
  try { localStorage.setItem(KEY, canvas.toDataURL("image/jpeg", 0.85)); } catch { throw new Error("Este aparelho não deixou guardar a foto."); }
  window.dispatchEvent(new Event(EVENT));
}

export default function Avatar({ name, onError }: { name: string; onError: (message: string) => void }) {
  const photo = usePhoto();
  return (
    <label className="avatar" title={photo ? "Trocar foto" : "Colocar foto"}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {photo ? <img src={photo} alt="" /> : <span aria-hidden="true">{name.trim()[0]?.toUpperCase()}</span>}
      {!photo && <span className="avatar-add" aria-hidden="true">+</span>}
      <input type="file" accept="image/*" aria-label={photo ? "Trocar foto de perfil" : "Colocar foto de perfil"} onChange={async (e) => {
        const input = e.currentTarget, file = input.files?.[0];
        try { if (file) await savePhoto(file); } catch (x) { onError((x as Error).message); }
        input.value = "";
      }} />
    </label>
  );
}
