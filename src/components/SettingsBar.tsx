import type { OutputLanguageMode } from '../../shared/schema';
import { useI18n } from '../lib/i18n';
import type { Settings, UiLanguage } from '../lib/settings';

interface Props {
  settings: Settings;
  onChange: (settings: Settings) => void;
}

export function SettingsBar({ settings, onChange }: Props) {
  const { t } = useI18n();
  return (
    <fieldset className="settings">
      <legend className="visually-hidden">{t('settings.label')}</legend>
      <div className="field">
        <label htmlFor="ui-language">{t('settings.ui')}</label>
        <select
          id="ui-language"
          value={settings.ui}
          onChange={(event) => onChange({ ...settings, ui: event.target.value as UiLanguage })}
        >
          <option value="en">English</option>
          <option value="pl">Polski</option>
        </select>
      </div>
      <div className="field">
        <label htmlFor="output-language">{t('settings.output')}</label>
        <select
          id="output-language"
          value={settings.output}
          aria-describedby="output-language-hint"
          onChange={(event) =>
            onChange({ ...settings, output: event.target.value as OutputLanguageMode })
          }
        >
          <option value="en">{t('settings.outputEnglish')}</option>
          <option value="document">{t('settings.outputDocument')}</option>
        </select>
      </div>
      <p id="output-language-hint" className="hint settings-hint">
        {t('settings.hint')}
      </p>
    </fieldset>
  );
}
