import { Image, ImageSourcePropType } from "react-native";

const pendingUris = new Set<string>();

/**
 * Warm local or remote image sources without blocking the current render.
 * Keeping a small in-flight cache prevents every inventory cell from starting
 * the same decode when a stack is represented in more than one place.
 */
export function preloadImageSources(sources: ImageSourcePropType[]) {
  const uris = new Set<string>();
  for (const source of sources) {
    try {
      const uri = Image.resolveAssetSource(source)?.uri;
      if (uri && !pendingUris.has(uri)) uris.add(uri);
    } catch {
      // A malformed legacy inventory entry must never take down the modal.
    }
  }

  for (const uri of uris) pendingUris.add(uri);
  void Promise.allSettled(Array.from(uris, (uri) => Image.prefetch(uri)));
}