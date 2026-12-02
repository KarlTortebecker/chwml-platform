import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Form, Input, Button, Typography, Grid } from 'antd';
import { MailOutlined, GlobalOutlined, TeamOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '../store/auth.store';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { BRAND } from '../theme/brand';
import { useStatsPubliques } from '../lib/statsPubliques';
import { LogoCsuMinsante, LogoMinsante, LogoSanteCommunautaire, TricoloreBar } from '../components/BrandLogos';

const { Title, Text } = Typography;
const { useBreakpoint } = Grid;

export function LoginPage() {
  const navigate  = useNavigate();
  const { t, i18n } = useTranslation('auth');
  const { login, isLoading } = useAuthStore();
  const [error, setError] = useState<string | null>(null);
  const [codeDemande, setCodeDemande] = useState(false);
  const screens = useBreakpoint();
  const isMobile = !screens.md;

  const chiffres = useStatsPubliques();
  // Chiffres réels du registre ; rien n'est affiché tant qu'on ne les connaît pas.
  const stats = chiffres
    ? [
        { icon: <TeamOutlined />, label: t('login.stats.agents', { count: chiffres.agents, nombre: chiffres.agents.toLocaleString(i18n.language?.startsWith('en') ? 'en-US' : 'fr-FR') }), sub: t('login.stats.agentsSub') },
        { icon: <GlobalOutlined />, label: t('login.stats.regions', { count: chiffres.regions }), sub: t('login.stats.regionsSub') },
      ]
    : [];

  const onFinish = async (v: { email: string; password: string; code?: string }) => {
    setError(null);
    try {
      const { mustChangePassword } = await login(v.email, v.password, v.code);
      navigate(mustChangePassword ? '/change-password' : '/dashboard', { replace: true });
    } catch (e) {
      // Squelette de la double authentification : le serveur réclame un code, l'écran le demande.
      const codeErreur = (e as { response?: { data?: { codeErreur?: string } } })?.response?.data?.codeErreur;
      if (codeErreur === 'MFA_REQUIS') {
        setCodeDemande(true);
        return;
      }
      setError(codeErreur === 'MFA_INVALIDE' ? t('login.invalidCode') : t('login.invalidCredentials'));
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', fontFamily: "'Inter', sans-serif" }}>
      <TricoloreBar height={5} />
      <div style={{ flex: 1, display: 'flex' }}>

      {/* ══════════════════ LEFT — Form ══════════════════ */}
      <div style={{
        flex: isMobile ? '1 1 auto' : '0 0 42%',
        width: isMobile ? '100%' : undefined,
        display: 'flex',
        flexDirection: 'column',
        background: '#fff',
      }}>
        {/* Top bar with logo */}
        <div style={{
          padding: isMobile ? '20px 20px 0' : '32px 48px',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        }}>
          {/* Réunion du 09/10/2026 : le logo du ministère en haut, celui des mains en bas. */}
          <LogoMinsante size={isMobile ? 48 : 60} />
          {/* Seul point d'accès à la langue avant authentification — le
              switcher du header n'existe que dans AppLayout, côté connecté. */}
          <LanguageSwitcher />
        </div>

        {/* Centered form area */}
        <div style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: isMobile ? '24px 20px' : '0 48px',
        }}>
          <div style={{ width: '100%', maxWidth: 400 }}>

            <Text style={{ color: '#6b7280', fontSize: 14, display: 'block', marginBottom: 8 }}>
              {t('login.welcome')}
            </Text>
            <Title level={2} style={{
              margin: '0 0 32px',
              color: '#111827',
              fontWeight: 800,
              fontSize: 28,
              lineHeight: 1.25,
              letterSpacing: '-0.4px',
            }}>
              {t('login.titleLine1')}<br />{t('login.titleLine2')}
            </Title>

            <Form layout="vertical" onFinish={onFinish} requiredMark={false}>

              <Form.Item
                name="email"
                label={<span style={{ fontWeight: 600, fontSize: 13, color: '#374151' }}>{t('login.emailLabel')}</span>}
                rules={[
                  { required: true, message: t('login.emailRequired') },
                  { type: 'email', message: t('login.emailInvalid') },
                ]}
                style={{ marginBottom: 16 }}
              >
                <Input
                  suffix={<MailOutlined style={{ color: '#9ca3af' }} />}
                  placeholder={t('login.emailPlaceholder')}
                  size="large"
                  style={{
                    borderRadius: 10, height: 52,
                    border: '1.5px solid #e5e7eb',
                    fontSize: 14, color: '#111827',
                  }}
                />
              </Form.Item>

              <Form.Item
                name="password"
                label={<span style={{ fontWeight: 600, fontSize: 13, color: '#374151' }}>{t('login.passwordLabel')}</span>}
                rules={[{ required: true, message: t('login.passwordRequired') }]}
                style={{ marginBottom: 28 }}
              >
                <Input.Password
                  placeholder="••••••••"
                  size="large"
                  autoComplete="current-password"
                  style={{
                    borderRadius: 10, height: 52,
                    border: '1.5px solid #e5e7eb',
                    fontSize: 14,
                  }}
                />
              </Form.Item>

              {codeDemande && (
                <Form.Item
                  name="code"
                  label={<span style={{ fontWeight: 600, fontSize: 13, color: '#374151' }}>{t('login.codeLabel')}</span>}
                  rules={[{ required: true, message: t('login.codeRequired') }]}
                  style={{ marginBottom: 28 }}
                >
                  <Input size="large" autoFocus inputMode="numeric" autoComplete="one-time-code" style={{ borderRadius: 10, height: 52 }} />
                </Form.Item>
              )}

              {error && (
                <div style={{
                  background: '#fdeced', border: '1px solid #f6c4c6',
                  borderRadius: 10, padding: '11px 16px',
                  color: '#c22127', fontSize: 13,
                  display: 'flex', alignItems: 'center', gap: 8,
                  marginBottom: 20,
                }}>
                  ⚠ {error}
                </div>
              )}

              <Button
                type="primary" htmlType="submit" loading={isLoading} block size="large"
                style={{
                  height: 52, borderRadius: 10,
                  background: BRAND.primaire, borderColor: BRAND.primaire, color: BRAND.encre,
                  fontWeight: 700, fontSize: 15,
                  boxShadow: '0 4px 16px rgba(238,171,20,0.35)',
                }}
              >
                {isLoading ? t('login.submitting') : t('login.submit')}
              </Button>

            </Form>
          </div>
        </div>

        {/* Bottom footer */}
        <div style={{ padding: isMobile ? '16px 20px' : '24px 48px' }}>
          <div style={{ marginBottom: 14 }}>
            <LogoSanteCommunautaire size={isMobile ? 56 : 68} small />
          </div>
          <Text style={{ color: '#d1d5db', fontSize: 11 }}>
            {t('login.footer')}
          </Text>
        </div>
      </div>

      {/* ══════════════════ RIGHT — Branding ══════════════════ */}
      {/* Masqué sur mobile : le split fixe 42/58 écrase le formulaire sur un
          petit écran, et ce panneau n'est que de la mise en avant, pas du
          contenu fonctionnel. */}
      {!isMobile && (
      <div style={{
        flex: '0 0 58%',
        position: 'relative',
        overflow: 'hidden',
        background: `linear-gradient(145deg, ${BRAND.creme} 0%, #fdf0c8 55%, ${BRAND.cremeFonce} 100%)`,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        padding: '64px 72px',
      }}>

        {/* Decorative circles */}
        {[
          { top: -140, right: -80,  size: 440, op: 0.16 },
          { top:   60, right: 120,  size: 200, op: 0.12 },
          { bottom: -140, left: -60, size: 380, op: 0.14 },
        ].map((c, i) => (
          <div key={i} style={{
            position: 'absolute',
            top:    'top'    in c ? c.top    : undefined,
            bottom: 'bottom' in c ? c.bottom : undefined,
            right:  'right'  in c ? c.right  : undefined,
            left:   'left'   in c ? c.left   : undefined,
            width: c.size, height: c.size, borderRadius: '50%',
            background: `rgba(238,171,20,${c.op})`,
            pointerEvents: 'none',
          }} />
        ))}

        {/* Content */}
        <div style={{ position: 'relative', zIndex: 1 }}>
          <div style={{ marginBottom: 24 }}>
            <LogoCsuMinsante size={190} small />
          </div>
          <Title level={1} style={{
            color: BRAND.encre, margin: '0 0 12px',
            fontSize: 38, fontWeight: 800,
            lineHeight: 1.15, letterSpacing: '-0.6px',
          }}>
            {t('login.brandingTitle')}
          </Title>

          <Text style={{
            color: '#6b5a2e',
            fontSize: 15, display: 'block', marginBottom: stats.length ? 40 : 0,
            letterSpacing: '0.01em',
          }}>
            {t('login.brandingSubtitle')}
          </Text>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {stats.map((s) => (
              <div key={s.label} style={{
                display: 'flex', alignItems: 'center', gap: 18,
                background: '#fff',
                border: `1px solid ${BRAND.primaireBord}`,
                borderRadius: 14, padding: '16px 22px',
              }}>
                <div style={{
                  width: 44, height: 44, borderRadius: 11,
                  background: BRAND.primaire,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 20, color: BRAND.encre, flexShrink: 0,
                }}>
                  {s.icon}
                </div>
                <div>
                  <div style={{ color: BRAND.encre, fontWeight: 700, fontSize: 16, lineHeight: 1.2 }}>
                    {s.label}
                  </div>
                  <div style={{ color: '#6b7280', fontSize: 12, marginTop: 3 }}>
                    {s.sub}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      )}

      </div>
    </div>
  );
}
