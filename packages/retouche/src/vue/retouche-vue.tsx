import { createRoot } from "react-dom/client";

import { Retouche, type RetoucheProps } from "../retouche";

/**
 * Shows the overlay on a Vue page, in a React root of its own. Import it in development only,
 * as it brings React along. Returns what takes the overlay off.
 */
export function mountRetouche(props: RetoucheProps): () => void {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  root.render(<Retouche {...props} />);
  return () => {
    root.unmount();
    container.remove();
  };
}
