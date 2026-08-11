import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Form, Input, Button, Typography } from 'antd';
import { LockOutlined, MailOutlined, GlobalOutlined, TeamOutlined, BankOutlined } from '@ant-design/icons';
import { useAuthStore } from '../store/auth.store';

const { Title, Text } = Typography;

const stats = [
  { icon: <GlobalOutlined />, label: '10 Régions',    sub: 'Couverture nationale' },
  { icon: <TeamOutlined />,   label: '31 887 ASCp',   sub: 'Agents enregistrés' },
  { icon: <BankOutlined />,   label: 'CHAI Cameroun', sub: 'MINSANTE-DOSTS' },
];

export function LoginPage() {
  const navigate = useNavigate();
  const { login, isLoading } = useAuthStore();
  const [error, setError] = useState<string | null>(null);

  const onFinish = async (values: { email: string; password: string }) => {
    setError(null);
    try {
      await login(values.email, values.password);
      navigate('/dashboard', { replace: true });
    } catch {
      setError('Email ou mot de passe incorrect');
    }
  };

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
    }}>

      {/* ── LEFT — form ─────────────────────────────────────────────── */}
      <div style={{
        flex: '0 0 42%',
        display: 'flex',
        flexDirection: 'column',
        padding: '40px 56px',
        background: '#fff',
      }}>

        {/* Logo */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 'auto' }}>
          <div style={{
            width: 36, height: 36, borderRadius: 9,
            background: '#0b3d2e',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: '#fff', fontSize: 16, fontWeight: 800,
          }}>⚕</div>
          <span style={{ fontWeight: 800, fontSize: 16, color: '#0b3d2e', letterSpacing: '-0.3px' }}>
            CHWML
          </span>
        </div>

        {/* Form block — centré verticalement */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', maxWidth: 380 }}>
          <Text style={{ color: '#6b7280', fontSize: 14, display: 'block', marginBottom: 6 }}>
            Bienvenue sur CHWML
          </Text>
          <Title level={2} style={{ margin: '0 0 36px', color: '#111827', fontWeight: 800, fontSize: 26 }}>
            Connectez-vous à votre espace
          </Title>

          <Form layout="vertical" onFinish={onFinish} requiredMark={false}>

            <Form.Item
              name="email"
              label={<span style={{ fontWeight: 600, fontSize: 13, color: '#374151' }}>E-mail</span>}
              rules={[{ required: true, type: 'email', message: 'Email requis' }]}
              style={{ marginBottom: 16 }}
            >
              <Input
                suffix={<MailOutlined style={{ color: '#9ca3af' }} />}
                placeholder="exemple@email.com"
                size="large"
                style={{
                  borderRadius: 8,
                  border: '1.5px solid #e5e7eb',
                  height: 48, fontSize: 14,
                }}
              />
            </Form.Item>

            <Form.Item
              name="password"
              label={<span style={{ fontWeight: 600, fontSize: 13, color: '#374151' }}>Mot de passe</span>}
              rules={[{ required: true, message: 'Mot de passe requis' }]}
              style={{ marginBottom: 28 }}
            >
              <Input.Password
                placeholder="••••••••"
                size="large"
                style={{
                  borderRadius: 8,
                  border: '1.5px solid #e5e7eb',
                  height: 48, fontSize: 14,
                }}
              />
            </Form.Item>

            {error && (
              <div style={{
                background: '#fef2f2', border: '1px solid #fecaca',
                borderRadius: 8, padding: '10px 14px',
                color: '#dc2626', fontSize: 13, marginBottom: 20,
                display: 'flex', alignItems: 'center', gap: 8,
              }}>
                ⚠ {error}
              </div>
            )}

            <Button
              type="primary"
              htmlType="submit"
              loading={isLoading}
              block
              size="large"
              style={{
                height: 48, borderRadius: 8,
                background: '#0b3d2e', borderColor: '#0b3d2e',
                fontWeight: 700, fontSize: 15,
                boxShadow: '0 4px 14px rgba(11,61,46,0.3)',
              }}
            >
              {isLoading ? 'Connexion…' : 'Se connecter'}
            </Button>
          </Form>
        </div>

        {/* Footer */}
        <Text style={{ color: '#d1d5db', fontSize: 11 }}>
          SNT Partners × CHAI Cameroun © 2026
        </Text>
      </div>

      {/* ── RIGHT — branding ────────────────────────────────────────── */}
      <div style={{
        flex: '0 0 58%',
        position: 'relative',
        overflow: 'hidden',
        background: 'linear-gradient(160deg, #0b3d2e 0%, #1a6b4f 55%, #0f5240 100%)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'flex-end',
        padding: '52px 56px',
        color: '#fff',
      }}>

        {/* Decorative circles */}
        <div style={{
          position: 'absolute', top: -100, right: -80,
          width: 420, height: 420, borderRadius: '50%',
          background: 'rgba(255,255,255,0.05)',
          pointerEvents: 'none',
        }} />
        <div style={{
          position: 'absolute', top: 80, right: 100,
          width: 240, height: 240, borderRadius: '50%',
          background: 'rgba(255,255,255,0.04)',
          pointerEvents: 'none',
        }} />
        <div style={{
          position: 'absolute', bottom: -120, left: -60,
          width: 360, height: 360, borderRadius: '50%',
          background: 'rgba(255,255,255,0.04)',
          pointerEvents: 'none',
        }} />

        {/* Headline */}
        <div style={{ position: 'relative', zIndex: 1 }}>
          <Title level={1} style={{
            color: '#fff', margin: '0 0 10px',
            fontSize: 38, fontWeight: 800,
            lineHeight: 1.15, letterSpacing: '-0.5px',
          }}>
            Plateforme Nationale<br />des ASCp du Cameroun
          </Title>
          <Text style={{ color: 'rgba(255,255,255,0.6)', fontSize: 15, display: 'block', marginBottom: 40 }}>
            Community Health Worker Master List
          </Text>

          {/* Stats cards */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {stats.map((s) => (
              <div key={s.label} style={{
                display: 'flex', alignItems: 'center', gap: 16,
                background: 'rgba(255,255,255,0.08)',
                border: '1px solid rgba(255,255,255,0.12)',
                borderRadius: 12, padding: '14px 20px',
                backdropFilter: 'blur(8px)',
              }}>
                <div style={{
                  width: 40, height: 40, borderRadius: 10,
                  background: 'rgba(255,255,255,0.13)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 18, color: 'rgba(255,255,255,0.9)', flexShrink: 0,
                }}>
                  {s.icon}
                </div>
                <div>
                  <div style={{ color: '#fff', fontWeight: 700, fontSize: 15 }}>{s.label}</div>
                  <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: 12, marginTop: 1 }}>{s.sub}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
