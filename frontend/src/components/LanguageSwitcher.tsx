import { useTranslation } from 'react-i18next';
import { GlobalOutlined } from '@ant-design/icons';

/**
 * Bascule fr/en directe (un seul clic, pas de menu) — persistée dans
 * localStorage par i18next-browser-languagedetector. Un simple toggle plutôt
 * qu'un choix parmi une liste : il n'y a que deux langues.
 */
export function LanguageSwitcher() {
  const { i18n } = useTranslation();
  const isEn = i18n.language?.startsWith('en');

  return (
    <div
      role="button"
      onClick={() => i18n.changeLanguage(isEn ? 'fr' : 'en')}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        cursor: 'pointer',
        color: '#6b7280',
        fontSize: 13,
        fontWeight: 600,
        padding: '4px 8px',
      }}
    >
      <GlobalOutlined style={{ fontSize: 16 }} />
      {isEn ? 'EN' : 'FR'}
    </div>
  );
}
