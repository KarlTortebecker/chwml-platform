import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Form, Input, Button, Typography } from 'antd';
import { LockOutlined, MailOutlined, GlobalOutlined, TeamOutlined, BankOutlined } from '@ant-design/icons';
import { useAuthStore } from '../store/auth.store';

const { Title, Text } = Typography;

const stats = [
  { icon: <GlobalOutlined />, label: '10 Régions', sub: 'Couverture nationale' },
  { icon: <TeamOutlined />,   label: '31 887 ASCp', sub: 'Agents enregistrés' },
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
      {/* ── Left — branding ─────────────────────────────────────────── */}
      <div style={{
        flex: '0 0 58%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '52px 56px',
        background: 'linear-gradient(160deg, #0b3d2e 0%, #1a6b4f 55%, #0f5240 100%)',
        color: '#fff',
        position: 'relative',
        overflow: 'hidden',
      }}>
        {/* Decorative circle */}
        <div style={{
          position: 'absolute', bottom: -120, right: -80,
          width: 380, height: 380, borderRadius: '50%',
          background: 'rgba(255,255,255,0.04)',
          pointerEvents: 'none',
        }} />
        <div style={{
          position: 'absolute', top: -60, right: 60,
          width: 200, height: 200, borderRadius: '50%',
          background: 'rgba(255,255,255,0.03)',
          pointerEvents: 'none',
        }} />

        {/* Logo */}
        <div>
          <div style={{
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            width: 48, height: 48, borderRadius: 12,
            background: 'rgba(255,255,255,0.12)',
            fontSize: 22, marginBottom: 28,
            border: '1px solid rgba(255,255,255,0.15)',
          }}>
            ⚕
          </div>
          <Title level={1} style={{
            color: '#fff', margin: '0 0 6px',
            fontSize: 40, fontWeight: 800, letterSpacing: '-0.5px', lineHeight: 1,
          }}>
            CHWML
          </Title>
          <Text style={{ color: 'rgba(255,255,255,0.6)', fontSize: 15, letterSpacing: '0.01em' }}>
            Community Health Worker Master List
          </Text>
        </div>

        {/* Stats */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {stats.map((s) => (
            <div key={s.label} style={{
              display: 'flex', alignItems: 'center', gap: 16,
              background: 'rgba(255,255,255,0.07)',
              border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: 12, padding: '14px 18px',
            }}>
              <div style={{
                width: 38, height: 38, borderRadius: 9,
                background: 'rgba(255,255,255,0.12)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 17, color: 'rgba(255,255,255,0.85)', flexShrink: 0,
              }}>
                {s.icon}
              </div>
              <div>
                <div style={{ color: '#fff', fontWeight: 700, fontSize: 15, lineHeight: 1.2 }}>{s.label}</div>
                <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: 12, marginTop: 2 }}>{s.sub}</div>
              </div>
            </div>
          ))}
        </div>

        {/* Footer */}
        <Text style={{ color: 'rgba(255,255,255,0.3)', fontSize: 11 }}>
          SNT Partners × CHAI Cameroun © 2026
        </Text>
      </div>

      {/* ── Right — form ────────────────────────────────────────────── */}
      <div style={{
        flex: '0 0 42%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        padding: '60px 52px',
        background: '#fff',
      }}>
        <div style={{ marginBottom: 36 }}>
          <Title level={2} style={{ margin: '0 0 8px', color: '#0b3d2e', fontWeight: 800, fontSize: 28 }}>
            Connexion
          </Title>
          <Text style={{ color: '#6b7280', fontSize: 14 }}>
            Accédez à votre espace CHWML
          </Text>
        </div>

        <Form layout="vertical" onFinish={onFinish} size="large" requiredMark={false}>
          <Form.Item
            name="email"
            rules={[{ required: true, type: 'email', message: 'Email requis' }]}
            style={{ marginBottom: 14 }}
          >
            <Input
              prefix={<MailOutlined style={{ color: '#9ca3af', marginRight: 4 }} />}
              placeholder="Email"
              style={{
                borderRadius: 10, height: 48,
                border: '1.5px solid #e5e7eb',
                fontSize: 14,
              }}
            />
          </Form.Item>

          <Form.Item
            name="password"
            rules={[{ required: true, message: 'Mot de passe requis' }]}
            style={{ marginBottom: 24 }}
          >
            <Input.Password
              prefix={<LockOutlined style={{ color: '#9ca3af', marginRight: 4 }} />}
              placeholder="Mot de passe"
              style={{
                borderRadius: 10, height: 48,
                border: '1.5px solid #e5e7eb',
                fontSize: 14,
              }}
            />
          </Form.Item>

          {error && (
            <div style={{
              background: '#fef2f2', border: '1px solid #fecaca',
              borderRadius: 10, padding: '10px 14px',
              color: '#dc2626', fontSize: 13, marginBottom: 16,
              display: 'flex', alignItems: 'center', gap: 8,
            }}>
              <span>⚠</span> {error}
            </div>
          )}

          <Button
            type="primary"
            htmlType="submit"
            loading={isLoading}
            block
            style={{
              height: 48, borderRadius: 10,
              background: '#0b3d2e', borderColor: '#0b3d2e',
              fontWeight: 700, fontSize: 15, letterSpacing: '0.01em',
              boxShadow: '0 4px 14px rgba(11,61,46,0.35)',
            }}
          >
            {isLoading ? 'Connexion…' : 'Se connecter'}
          </Button>
        </Form>

        <div style={{
          marginTop: 'auto', paddingTop: 40,
          borderTop: '1px solid #f3f4f6',
          textAlign: 'center',
        }}>
          <Text style={{ color: '#d1d5db', fontSize: 11 }}>
            MINSANTE-DOSTS · Plateforme Nationale CHWML · 2026
          </Text>
        </div>
      </div>
    </div>
  );
}
