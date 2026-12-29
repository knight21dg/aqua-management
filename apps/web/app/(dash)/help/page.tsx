'use client';

/** Short answers, each farm's safe water, and a way to tell someone about a problem. */
import { limitsOf, PARAMETERS } from '@aquaflow/farm';
import { useState } from 'react';
import { useFarmData } from '../../../components/data';
import { Card, PageHead, Section } from '../../../components/ui';
import { useView } from '../../../components/view';
import { FARM_PACK } from '../../../lib/access';
import type { Key } from '../../../lib/i18n';

const ANSWERS: [Key, Key][] = [
  ['helpEntry', 'helpEntryAnswer'],
  ['helpRed', 'helpRedAnswer'],
  ['helpFigure', 'helpFigureAnswer'],
  ['helpMistake', 'helpMistakeAnswer'],
];

export default function HelpPage() {
  const { t } = useView();
  const { data, packs } = useFarmData();
  const [words, setWords] = useState('');
  const said = words.trim();
  return (
    <>
      <PageHead title={t('resources')} />
      <Section title={t('howTo')}>
        <div className="card">
          {ANSWERS.map(([question, answer]) => (
            <details key={question}>
              <summary>{t(question)}</summary>
              <p>{t(answer)}</p>
            </details>
          ))}
        </div>
      </Section>
      {packs.includes(FARM_PACK) &&
        data.farms.map((farm) => {
          const limits = limitsOf(data, farm.id);
          return (
            <Card key={farm.id} title={`${t('safeWater')} · ${farm.name}`}>
              <ul className="plain">
                {PARAMETERS.map((p) => {
                  const low = p.min ? limits[p.min] : undefined;
                  const high = p.max ? limits[p.max] : undefined;
                  if (low === undefined && high === undefined) return null;
                  const range = low === undefined ? t('atMost', { n: high! }) : high === undefined ? t('atLeast', { n: low }) : `${low} – ${high}`;
                  return (
                    <li key={p.key}>
                      {t(`p_${p.key}`)}: <strong>{range}</strong>
                    </li>
                  );
                })}
              </ul>
            </Card>
          );
        })}
      <div id="issue">
        <Section title={t('raiseIssue')} note={t('raiseIssueNote')}>
          <div className="card">
            <label className="field">
              <span>{t('issueLabel')}</span>
              <textarea rows={4} maxLength={600} value={words} onChange={(e) => setWords(e.target.value)} />
            </label>
            <div className="buttons">
              {said ? (
                <a className="button primary" href={`https://wa.me/?text=${encodeURIComponent(`AquaFlow: ${said}`)}`} target="_blank" rel="noopener noreferrer">
                  {t('sendWhatsapp')}
                </a>
              ) : (
                <button type="button" disabled>
                  {t('sendWhatsapp')}
                </button>
              )}
            </div>
          </div>
        </Section>
      </div>
    </>
  );
}
