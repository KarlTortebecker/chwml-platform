import { useTranslation } from 'react-i18next';
import { Dropdown } from 'antd';
import type { MenuProps } from 'antd';
import { GlobalOutlined } from '@ant-design/icons';

const LANGUES = [
  { code: 'fr', label: 'Français' },
  { code: 'en', label: 'English' },
];

/** Sélecteur de langue fr/en, persisté dans localStorage par i18next-browser-languagedetector. */
export function LanguageSwitcher() {
  const { i18n } = useTranslation();

  const items: MenuProps['items'] = LANGUES.map((l) => ({
    key: l.code,
    label: l.label,
    disabled: i18n.language?.startsWith(l.code),
  }));

  return (
    <Dropdown
      menu={{ items, onClick: ({ key }) => i18n.changeLanguage(key) }}
      placement="bottomRight"
    >
      <div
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
        {i18n.language?.startsWith('en') ? 'EN' : 'FR'}
      </div>
    </Dropdown>
  );
}
