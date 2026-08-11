import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Form, Input, Button, Alert, Typography } from 'antd';
import { LockOutlined, MailOutlined } from '@ant-design/icons';
import { useAuthStore } from '../store/auth.store';

const { Title, Text } = Typography;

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
      background: 'linear-gradient(135deg, #0d4f3c 0%, #1a7a5e 50%, #0d4f3c 100%)',
    }}>
      {/* Left panel — branding */}
      <div style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        padding: '60px',
        color: '#fff',
      }}>
        <div style={{ marginBottom: 48 }}>
          <div style={{
            width: 56, height: 56, borderRadius: 14,
            background: 'rgba(255,255,255,0.15)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 28, marginBottom: 24,
          }}>🏥</div>
          <Title level={1} style={{ color: '#fff', margin: 0, fontSize: 36, fontWeight: 700 }}>
            CHWML
          </Title>
          <Text style={{ color: 'rgba(255,255,255,0.75)', fontSize: 16 }}>
            Community Health Worker Master List
          </Text>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {[
            { icon: '📍', label: '10 Régions', sub: 'Couverture nationale' },
            { icon: '👥', label: '31 887 ASCp', sub: 'Agents enregistrés' },
            { icon: '🏗️', label: 'CHAI Cameroun', sub: 'MINSANTE-DOSTS' },
          ].map((item) => (
            <div key={item.label} style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div style={{
                width: 44, height: 44, borderRadius: 10,
                background: 'rgba(255,255,255,0.12)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 20, flexShrink: 0,
              }}>{item.icon}</div>
              <div>
                <div style={{ color: '#fff', fontWeight: 600 }}>{item.label}</div>
                <div style={{ color: 'rgba(255,255,255,0.6)', fontSize: 13 }}>{item.sub}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Right panel — login form */}
      <div style={{
        width: 460,
        background: '#fff',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        padding: '60px 48px',
        boxShadow: '-8px 0 40px rgba(0,0,0,0.15)',
      }}>
        <Title level={2} style={{ margin: '0 0 8px', color: '#0d4f3c' }}>Connexion</Title>
        <Text style={{ color: '#6b7280', marginBottom: 36, display: 'block' }}>
          Accédez à votre espace CHWML
        </Text>

        {error && (
          <Alert message={error} type="error" showIcon style={{ marginBottom: 24, borderRadius: 8 }} />
        )}

        <Form layout="vertical" onFinish={onFinish} size="large">
          <Form.Item
            name="email"
            rules={[{ required: true, type: 'email', message: 'Email requis' }]}
          >
            <Input
              prefix={<MailOutlined style={{ color: '#9ca3af' }} />}
              placeholder="Email"
              style={{ borderRadius: 8 }}
            />
          </Form.Item>

          <Form.Item
            name="password"
            rules={[{ required: true, message: 'Mot de passe requis' }]}
          >
            <Input.Password
              prefix={<LockOutlined style={{ color: '#9ca3af' }} />}
              placeholder="Mot de passe"
              style={{ borderRadius: 8 }}
            />
          </Form.Item>

          <Button
            type="primary"
            htmlType="submit"
            loading={isLoading}
            block
            style={{
              height: 46, borderRadius: 8, marginTop: 8,
              background: '#0d4f3c', borderColor: '#0d4f3c',
              fontWeight: 600, fontSize: 15,
            }}
          >
            Se connecter
          </Button>
        </Form>

        <Text style={{ color: '#9ca3af', fontSize: 12, marginTop: 40, textAlign: 'center', display: 'block' }}>
          SNT Partners × CHAI Cameroun — MINSANTE-DOSTS<br />
          © 2026 Plateforme CHWML
        </Text>
      </div>
    </div>
  );
}
