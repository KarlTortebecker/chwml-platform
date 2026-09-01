import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Form, Input, Button, Typography, Grid } from 'antd';
import { LockOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { api } from '../lib/api';
import { useAuthStore } from '../store/auth.store';

const { Title, Text } = Typography;
const { useBreakpoint } = Grid;

export function ChangePasswordPage() {
  const navigate = useNavigate();
  const { t } = useTranslation('auth');
  const clearMustChangePassword = useAuthStore((s) => s.clearMustChangePassword);
  const screens = useBreakpoint();
  const isMobile = !screens.md;

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onFinish = async (v: {
    currentPassword: string;
    newPassword: string;
    confirm: string;
  }) => {
    setError(null);
    setLoading(true);
    try {
      await api.post('/auth/change-password', {
        currentPassword: v.currentPassword,
        newPassword: v.newPassword,
      });
      clearMustChangePassword();
      navigate('/dashboard', { replace: true });
    } catch (e: any) {
      const msg = e?.response?.data?.message;
      setError(msg ?? t('changePassword.genericError'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'linear-gradient(145deg, #0a3528 0%, #155c42 45%, #0d4a36 100%)',
        padding: isMobile ? '24px 16px' : '48px 24px',
      }}
    >
      <div
        style={{
          background: '#fff',
          borderRadius: 16,
          padding: isMobile ? '32px 24px' : '48px 48px',
          width: '100%',
          maxWidth: 460,
          boxShadow: '0 24px 64px rgba(0,0,0,0.18)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 32 }}>
          <div
            style={{
              width: 38,
              height: 38,
              borderRadius: 10,
              background: '#0b3d2e',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#fff',
              fontSize: 18,
              fontWeight: 700,
              flexShrink: 0,
            }}
          >
            ⚕
          </div>
          <span style={{ fontWeight: 800, fontSize: 17, color: '#0b3d2e', letterSpacing: '-0.3px' }}>
            CHWML
          </span>
        </div>

        <Text style={{ color: '#6b7280', fontSize: 14, display: 'block', marginBottom: 6 }}>
          {t('changePassword.accountSecurity')}
        </Text>
        <Title
          level={3}
          style={{
            margin: '0 0 8px',
            color: '#111827',
            fontWeight: 800,
            fontSize: isMobile ? 22 : 26,
            letterSpacing: '-0.3px',
          }}
        >
          {t('changePassword.title')}
        </Title>
        <Text style={{ color: '#6b7280', fontSize: 13, display: 'block', marginBottom: 32 }}>
          {t('changePassword.subtitle')}
        </Text>

        <Form layout="vertical" onFinish={onFinish} requiredMark={false}>
          <Form.Item
            name="currentPassword"
            label={
              <span style={{ fontWeight: 600, fontSize: 13, color: '#374151' }}>
                {t('changePassword.currentPasswordLabel')}
              </span>
            }
            rules={[{ required: true, message: t('changePassword.required') }]}
            style={{ marginBottom: 16 }}
          >
            <Input.Password
              prefix={<LockOutlined style={{ color: '#9ca3af' }} />}
              placeholder={t('changePassword.currentPasswordPlaceholder')}
              size="large"
              style={{ borderRadius: 10, height: 52, border: '1.5px solid #e5e7eb', fontSize: 14 }}
            />
          </Form.Item>

          <Form.Item
            name="newPassword"
            label={
              <span style={{ fontWeight: 600, fontSize: 13, color: '#374151' }}>
                {t('changePassword.newPasswordLabel')}
              </span>
            }
            rules={[
              { required: true, message: t('changePassword.required') },
              { min: 8, message: t('changePassword.minLength') },
            ]}
            style={{ marginBottom: 16 }}
          >
            <Input.Password
              prefix={<LockOutlined style={{ color: '#9ca3af' }} />}
              placeholder={t('changePassword.newPasswordPlaceholder')}
              size="large"
              style={{ borderRadius: 10, height: 52, border: '1.5px solid #e5e7eb', fontSize: 14 }}
            />
          </Form.Item>

          <Form.Item
            name="confirm"
            label={
              <span style={{ fontWeight: 600, fontSize: 13, color: '#374151' }}>
                {t('changePassword.confirmPasswordLabel')}
              </span>
            }
            dependencies={['newPassword']}
            rules={[
              { required: true, message: t('changePassword.required') },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue('newPassword') === value) {
                    return Promise.resolve();
                  }
                  return Promise.reject(new Error(t('changePassword.mismatch')));
                },
              }),
            ]}
            style={{ marginBottom: 28 }}
          >
            <Input.Password
              prefix={<LockOutlined style={{ color: '#9ca3af' }} />}
              placeholder={t('changePassword.confirmPasswordPlaceholder')}
              size="large"
              style={{ borderRadius: 10, height: 52, border: '1.5px solid #e5e7eb', fontSize: 14 }}
            />
          </Form.Item>

          {error && (
            <div
              style={{
                background: '#fef2f2',
                border: '1px solid #fecaca',
                borderRadius: 10,
                padding: '11px 16px',
                color: '#dc2626',
                fontSize: 13,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                marginBottom: 20,
              }}
            >
              ⚠ {error}
            </div>
          )}

          <Button
            type="primary"
            htmlType="submit"
            loading={loading}
            block
            size="large"
            style={{
              height: 52,
              borderRadius: 10,
              background: '#0d4f3c',
              borderColor: '#0d4f3c',
              fontWeight: 700,
              fontSize: 15,
              boxShadow: '0 4px 16px rgba(13,79,60,0.28)',
            }}
          >
            {loading ? t('changePassword.submitting') : t('changePassword.submit')}
          </Button>
        </Form>
      </div>
    </div>
  );
}
