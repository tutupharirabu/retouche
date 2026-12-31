import { view } from "../../../view/view";
import type { ChoiceOption } from "./choice";
import { SelectField } from "./select/select-field";

export const LANGUAGE_NAME = "Language";
export const LISTENING_GROUP_NAME = "Listening";
export const BROWSER_NAME = "Browser";

const LANGUAGES = [
  "en-US",
  "en-GB",
  "fr-FR",
  "de-DE",
  "es-ES",
  "it-IT",
  "pt-BR",
  "nl-NL",
  "pl-PL",
  "sv-SE",
  "ja-JP",
  "ko-KR",
  "zh-CN",
  "hi-IN",
  "id-ID",
];

function languageName(names: Intl.DisplayNames, code: string): string {
  try {
    return names.of(code) ?? code;
  } catch {
    return code;
  }
}

function languageOptions(current: string): ChoiceOption<string>[] {
  const names = new Intl.DisplayNames([navigator.language], {
    type: "language",
  });
  const codes = new Set([current, ...navigator.languages, ...LANGUAGES]);
  return [...codes].map((code) => ({
    label: languageName(names, code),
    value: code,
  }));
}

interface LanguageSelectProps {
  language: string;
  onPick: (language: string) => void;
}

export const LanguageSelect = view<LanguageSelectProps>(
  "LanguageSelect",
  { language: null, onPick: null },
  (props) => () => {
    const { language, onPick } = props;
    return (
      <SelectField
        about={null}
        name={LANGUAGE_NAME}
        onPick={onPick}
        options={languageOptions(language)}
        value={language}
      />
    );
  }
);
