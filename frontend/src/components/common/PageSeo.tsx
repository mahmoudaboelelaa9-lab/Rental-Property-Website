import { useEffect } from "react";

interface PageSeoProps {
  title: string;
  description?: string;
}

export const PageSeo: React.FC<PageSeoProps> = ({ title, description }) => {
  useEffect(() => {
    const previousTitle = document.title;
    document.title = `${title} | Sakan`;

    let metaTag = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    const hadMeta = Boolean(metaTag);
    const previousDescription = metaTag?.getAttribute("content") ?? "";

    if (description) {
      if (!metaTag) {
        metaTag = document.createElement("meta");
        metaTag.name = "description";
        document.head.appendChild(metaTag);
      }
      metaTag.content = description;
    }

    return () => {
      document.title = previousTitle;
      if (description && metaTag) {
        if (hadMeta) {
          metaTag.content = previousDescription;
        } else {
          metaTag.remove();
        }
      }
    };
  }, [title, description]);

  return null;
};
