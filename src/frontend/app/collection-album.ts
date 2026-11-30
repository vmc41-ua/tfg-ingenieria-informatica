import type { Content, TDocumentDefinitions } from "pdfmake/interfaces";
import { dateLabel, type Artwork, type Profile } from "./api";

export async function downloadAlbum(name: string, artworks: Artwork[], profiles: Profile[], dedication?: string | null, coverArtworkId?: string | null) {
  if (artworks.length === 0) throw new Error("La colección está vacía.");

  const [{ default: pdfMake }, { default: fonts }] = await Promise.all([
    import("pdfmake/build/pdfmake"),
    import("pdfmake/build/vfs_fonts"),
  ]);
  pdfMake.addVirtualFileSystem(fonts);

  const ordered = [...artworks].sort((a, b) => a.id === coverArtworkId ? -1 : b.id === coverArtworkId ? 1 : 0);
  const content: Content[] = [];
  if (dedication) content.push({ text: dedication, fontSize: 13, italics: true, color: "#7653a4", margin: [0, 0, 0, 24] });
  for (const [index, artwork] of ordered.entries()) {
    const response = await fetch(artwork.previewUrl ?? artwork.photoUrl, { cache: "no-store" });
    if (!response.ok) throw new Error("No se pudo descargar una de las fotografías.");
    const photo = await response.blob();
    const image = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("No se pudo leer la fotografía."));
      reader.readAsDataURL(photo);
    });
    const author = profiles.find(profile => profile.id === artwork.childProfileId)?.name;
    content.push({
      stack: [
        { text: artwork.title, fontSize: 20, bold: true, color: "#7653a4", margin: [0, 0, 0, 8] },
        { text: [author, dateLabel(artwork.creationDate), artwork.creationPlace].filter(Boolean).join(" · "), color: "#6d6775", margin: [0, 0, 0, 20] },
        { image, fit: [507, 400], alignment: "center", margin: [0, 0, 0, 20] },
        { text: artwork.description ?? "", fontSize: 11, lineHeight: 1.3 },
      ],
      pageBreak: index > 0 ? "before" : undefined,
    });
  }

  const document: TDocumentDefinitions = {
    info: { title: name, creator: "Recuerdos" },
    pageSize: "A4",
    pageMargins: [44, 64, 44, 48],
    defaultStyle: { font: "Roboto", fontSize: 10, color: "#353638" },
    header: { text: name, margin: [44, 24, 44, 0], fontSize: 10, color: "#6d6775" },
    footer: (page, total) => ({
      columns: [{ text: "Recuerdos" }, { text: `${page} / ${total}`, alignment: "right" }],
      margin: [44, 16, 44, 0], color: "#6d6775", fontSize: 9,
    }),
    content,
  };
  const filename = name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, "-").replace(/[. ]+$/, "").slice(0, 100) || "Colección";
  await pdfMake.createPdf(document).download(`${filename}.pdf`);
}
