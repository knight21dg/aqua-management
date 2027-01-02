'use client';

import { BackToSettings, Row } from '../../../../components/settings';
import { Choice, PageHead } from '../../../../components/ui';
import { LanguageSwitch, useNamesOfView, useView } from '../../../../components/view';
import { Accent, ACCENTS, MODES } from '../../../../lib/theme';

export default function DisplayPage() {
  const { t, mode, accent, choose } = useView();
  const { modeName, accentName } = useNamesOfView();
  return (
    <>
      <BackToSettings />
      <PageHead title={t('setDisplay')} note={t('displayNote')} />
      <ul className="set-rows card">
        <Row label={t('language')}>
          <LanguageSwitch />
        </Row>
        <Row label={t('mode')}>
          <Choice label={t('mode')} value={mode} options={MODES.map((m) => [m, modeName[m]])} onChange={(m) => choose({ mode: m })} />
        </Row>
        <Row label={t('theme')}>
          <div className="swatches" role="group" aria-label={t('theme')}>
            {(Object.keys(ACCENTS) as Accent[]).map((a) => (
              <button key={a} type="button" aria-pressed={a === accent} onClick={() => choose({ accent: a })}>
                <span style={{ background: ACCENTS[a].light.accent }} aria-hidden="true">
                  {a === accent && '✓'}
                </span>
                {accentName[a]}
              </button>
            ))}
          </div>
        </Row>
      </ul>
    </>
  );
}
