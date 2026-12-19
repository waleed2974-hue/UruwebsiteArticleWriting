import "server-only";
import { revalidatePath, revalidateTag } from "next/cache";

/** Titles appear in the rails of every page, so a published change refreshes the whole public site. */
export function revalidatePublic() {
  revalidatePath("/", "layout");
  revalidatePath("/sitemap.xml");
  revalidateTag("popular");
}

export const revalidateArticle = (slug: string) => {
  revalidatePath(`/ur/articles/${slug}`);
  revalidatePath(`/en/articles/${slug}`);
};
