import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Form, Input, Button, Typography, Grid } from 'antd';
import { MailOutlined, GlobalOutlined, TeamOutlined, BankOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '../store/auth.store';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { BRAND } from '../theme/brand';
import { CsuLogo, MinsanteLogo, TricoloreBar } from '../components/BrandLogos';

const { Title, Text } = Typography;
const { useBreakpoint } = Grid;

export function LoginPage() {
  const navigate  = useNavigate();
  const { t } = useTranslation('auth');
  const { login, isLoading } = useAuthStore();
  const [error, setError] = useState<string | null>(null);
  const screens = useBreakpoint();
  const isMobile = !screens.md;

  const stats = [
    { icon: <GlobalOutlined />, label: t('login.stats.regions'), sub: t('login.stats.regionsSub') },
    { icon: <TeamOutlined />,   label: t('login.stats.agents'),  sub: t('login.stats.agentsSub') },
    { icon: <BankOutlined />,   label: t('login.stats.partner'), sub: t('login.stats.partnerSub') },
  ];

  const onFinish = async (v: { email: string; password: string }) => {
    setError(null);
    try {
      const { mustChangePassword } = await login(v.email, v.password);
      navigate(mustChangePassword ? '/change-password' : '/dashboard', { replace: true });
    } catch {
      setError(t('login.invalidCredentials'));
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
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 12 }}>
            <CsuLogo size={isMobile ? 40 : 48} small />
            <span style={{ fontWeight: 800, fontSize: 17, color: BRAND.vertFonce, letterSpacing: '-0.3px' }}>
              CHWML
            </span>
          </div>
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
                rules={[{ required: true, type: 'email', message: t('login.emailRequired') }]}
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
                  background: BRAND.vert, borderColor: BRAND.vert,
                  fontWeight: 700, fontSize: 15,
                  boxShadow: '0 4px 16px rgba(12,125,65,0.28)',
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
            <MinsanteLogo size={isMobile ? 40 : 48} />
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
        background: 'linear-gradient(145deg, #053f20 0%, #0a6a37 55%, #0c7d41 100%)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        padding: '64px 72px',
      }}>

        {/* Decorative circles */}
        {[
          { top: -140, right: -80,  size: 440, op: 0.06 },
          { top:   60, right: 120,  size: 200, op: 0.04 },
          { bottom: -140, left: -60, size: 380, op: 0.05 },
        ].map((c, i) => (
          <div key={i} style={{
            position: 'absolute',
            top:    'top'    in c ? c.top    : undefined,
            bottom: 'bottom' in c ? c.bottom : undefined,
            right:  'right'  in c ? c.right  : undefined,
            left:   'left'   in c ? c.left   : undefined,
            width: c.size, height: c.size, borderRadius: '50%',
            background: `rgba(255,255,255,${c.op})`,
            pointerEvents: 'none',
          }} />
        ))}

        {/* Content */}
        <div style={{ position: 'relative', zIndex: 1 }}>
          <div style={{
            background: '#fff', borderRadius: 20, padding: '16px 24px',
            display: 'inline-flex', alignItems: 'center', gap: 20, marginBottom: 32,
            boxShadow: '0 12px 32px rgba(0,0,0,0.25)',
          }}>
            <MinsanteLogo size={140} />
            <CsuLogo size={140} />
          </div>
          <Title level={1} style={{
            color: '#fff', margin: '0 0 12px',
            fontSize: 42, fontWeight: 800,
            lineHeight: 1.15, letterSpacing: '-0.6px',
          }}>
            {t('login.brandingTitleLine1')}<br />{t('login.brandingTitleLine2')}
          </Title>

          <Text style={{
            color: 'rgba(255,255,255,0.55)',
            fontSize: 15, display: 'block', marginBottom: 48,
            letterSpacing: '0.01em',
          }}>
            {t('login.brandingSubtitle')}
          </Text>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {stats.map((s) => (
              <div key={s.label} style={{
                display: 'flex', alignItems: 'center', gap: 18,
                background: 'rgba(255,255,255,0.08)',
                border: '1px solid rgba(255,255,255,0.12)',
                borderRadius: 14, padding: '16px 22px',
              }}>
                <div style={{
                  width: 44, height: 44, borderRadius: 11,
                  background: 'rgba(255,255,255,0.12)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 20, color: 'rgba(255,255,255,0.9)', flexShrink: 0,
                }}>
                  {s.icon}
                </div>
                <div>
                  <div style={{ color: '#fff', fontWeight: 700, fontSize: 16, lineHeight: 1.2 }}>
                    {s.label}
                  </div>
                  <div style={{ color: 'rgba(255,255,255,0.45)', fontSize: 12, marginTop: 3 }}>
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
