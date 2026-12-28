import { createRoot } from "react-dom/client";

import { Tiksara, type TiksaraProps } from "../tiksara";

/**
 * Shows the overlay on a Vue page, in a React root of its own. Import it in development only,
 * as it brings React along. Returns what takes the overlay off.
 */
export function mountTiksara(props: TiksaraProps): () => void {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  root.render(<Tiksara {...props} />);
  return () => {
    root.unmount();
    container.remove();
  };
}
