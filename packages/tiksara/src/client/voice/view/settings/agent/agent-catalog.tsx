import { shallowRef, useId } from "vue";

import type { CatalogAgent } from "../../../../../protocol";
import { Popover, popoverTrigger } from "../../../../shell/floating/popover";
import { PlusIcon } from "../../../../shell/icons";
import { view } from "../../../../view/view";
import { CopyButton } from "../../../feedback/copy/copy-button";
import type { Copier } from "../../../feedback/copy/use-copier";

export const CATALOG_NAME = "Agents you can install";
export const COPY_INSTALL_NAME = "Copy install command";
export const CATALOG_SEARCH_NAME = "Search agents";

const CATALOG_PLACING = {
  align: "end",
  collisionPadding: 8,
  side: "bottom",
  sideOffset: 6,
} as const;

interface CatalogProps {
  copier: Copier;
  entries: CatalogAgent[];
}

export const InstallCommand = view<{ copier: Copier; entry: CatalogAgent }>(
  "InstallCommand",
  { copier: null, entry: null },
  (props) => () => {
    const { copier, entry } = props;
    const { install, url } = entry;
    if (install !== null) {
      return (
        <span class="dt-voice-hint dt-voice-install">
          <code>{install}</code>
          <CopyButton
            copier={copier}
            label={`${COPY_INSTALL_NAME} for ${entry.name}`}
            request={{ format: () => install, items: [], key: entry.id }}
            variant="icon"
          />
        </span>
      );
    }
    return url === null ? null : (
      <span class="dt-voice-hint">
        <a href={url} rel="noreferrer" target="_blank">
          How to install {entry.name}
        </a>
      </span>
    );
  }
);

// Every word typed must appear in the agent's name or in what it says it is.
function mentionsEvery(entry: CatalogAgent, query: string): boolean {
  const text = `${entry.name} ${entry.description}`.toLocaleLowerCase();
  return query
    .trim()
    .toLocaleLowerCase()
    .split(/\s+/u)
    .every((word) => text.includes(word));
}

const CatalogEntries = view<CatalogProps & { listId: string }>(
  "CatalogEntries",
  { copier: null, entries: null, listId: null },
  (props) => () => (
    <ul aria-label={CATALOG_NAME} id={props.listId}>
      {props.entries.map((entry) => (
        <li key={entry.id}>
          <span class="dt-voice-catalog-name">{entry.name}</span>
          {entry.description !== "" && (
            <span class="dt-voice-hint">{entry.description}</span>
          )}
          <InstallCommand copier={props.copier} entry={entry} />
        </li>
      ))}
    </ul>
  )
);

const CatalogList = view<CatalogProps>(
  "CatalogList",
  { copier: null, entries: null },
  (props) => {
    const listId = useId();
    const query = shallowRef("");
    return () => {
      const found = props.entries.filter((entry) =>
        mentionsEvery(entry, query.value)
      );
      return (
        <div class="dt-voice-catalog">
          <input
            aria-controls={listId}
            aria-label={CATALOG_SEARCH_NAME}
            autocomplete="off"
            class="dt-voice-key-input dt-voice-catalog-search"
            onInput={({ currentTarget }) => {
              if (currentTarget instanceof HTMLInputElement) {
                query.value = currentTarget.value;
              }
            }}
            placeholder={CATALOG_SEARCH_NAME}
            spellcheck={false}
            type="search"
            value={query.value}
          />
          <p class="dt-voice-hint">Once installed, they show up in Agent.</p>
          {found.length > 0 ? (
            <CatalogEntries
              copier={props.copier}
              entries={found}
              listId={listId}
            />
          ) : (
            <p class="dt-voice-hint" role="status">
              No agent matches “{query.value.trim()}”.
            </p>
          )}
        </div>
      );
    };
  }
);

export const CatalogButton = view<CatalogProps>(
  "CatalogButton",
  { copier: null, entries: null },
  (props) => {
    const isOpen = shallowRef(false);
    const button = shallowRef<HTMLButtonElement | null>(null);
    const popupId = useId();
    return () => (
      <>
        <button
          aria-label={CATALOG_NAME}
          class="dt-voice-catalog-button"
          onClick={() => {
            isOpen.value = !isOpen.value;
          }}
          ref={button}
          title={CATALOG_NAME}
          type="button"
          {...popoverTrigger(isOpen.value, popupId)}
        >
          <PlusIcon />
        </button>
        <Popover
          anchor={() => button.value}
          focusFirst={(popup) => popup.querySelector("input")}
          isOpen={isOpen.value}
          label={CATALOG_NAME}
          onClose={() => {
            isOpen.value = false;
          }}
          placing={CATALOG_PLACING}
          popupClass="dt-popover dt-voice-catalog-popup"
          popupId={popupId}
          trigger={() => button.value}
        >
          <CatalogList copier={props.copier} entries={props.entries} />
        </Popover>
      </>
    );
  }
);
