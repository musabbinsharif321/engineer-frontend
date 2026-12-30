'use client';

import { Shell } from '@/components/Shell';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { useState, useEffect, useCallback, useRef } from 'react';
import { 
  Building2, Phone, Settings as SettingsIcon, Users, UserPlus, 
  Shield, ShieldCheck, KeyRound, Edit2, Trash2, CheckCircle2, 
  Lock, Eye, EyeOff, User, Camera, Upload, Mail, Sparkles, Image as ImageIcon, ShieldAlert, MessageSquare, Calculator
} from 'lucide-react';
import { api, UserData, PartyData } from '@/lib/api';
import { useAuth } from '@/lib/authContext';
import { useShopSettings } from '@/lib/shopSettingsContext';
import { useTranslation } from '@/lib/languageContext';
import { LanguageSettingsCard } from '@/components/LanguageSettingsCard';
import { cn } from '@/lib/utils';
import { toEnglishDigits } from '@/lib/bengaliUtils';

export default function SettingsPage() {
  const { user: currentUser, token, isAdmin, refreshUser } = useAuth();
  const { t, isEn, formatDigits } = useTranslation();
  const fontClass = isEn ? 'font-sans' : 'font-bengali';
  const { settings: shopSettings, updateSettings } = useShopSettings();

  // 0. Shop / Business Info State (for Admin)
  const [shopDraft, setShopDraft] = useState<{
    business_name?: string;
    phone?: string;
    email?: string;
    address?: string;
    receipt_footer?: string;
  }>({});
  const [isSavingShop, setIsSavingShop] = useState(false);

  // 0.2 Auto-SMS Settings State
  const [smsDraft, setSmsDraft] = useState<{
    sms_enabled?: boolean;
    sms_provider?: string;
    sms_api_key?: string;
    sms_sender_id?: string;
    sms_custom_url?: string;
    sms_template?: string;
  }>({});
  const [isSavingSms, setIsSavingSms] = useState(false);
  const [testSmsPhone, setTestSmsPhone] = useState('');
  const [isTestingSms, setIsTestingSms] = useState(false);

  // 0.2.1 Auto-Email Invoice Settings State
  const [isSavingEmailInvoice, setIsSavingEmailInvoice] = useState(false);
  const [testInvoiceEmail, setTestInvoiceEmail] = useState('');
  const [isTestingEmailInvoice, setIsTestingEmailInvoice] = useState(false);
  const emailInvoiceEnabled = shopSettings?.email_invoice_enabled !== false;

  const handleToggleEmailInvoice = async () => {
    const nextVal = !emailInvoiceEnabled;
    try {
      setIsSavingEmailInvoice(true);
      await updateSettings({ email_invoice_enabled: nextVal });
      toast.success(
        nextVal
          ? (isEn ? 'Auto-Email Invoice enabled.' : 'অটো-ইমেইল ইনভয়েস চালু করা হয়েছে।')
          : (isEn ? 'Auto-Email Invoice disabled.' : 'অটো-ইমেইল ইনভয়েস বন্ধ করা হয়েছে।')
      );
    } catch (err: any) {
      toast.error(err?.message || (isEn ? 'Failed to update email setting.' : 'ইমেইল সেটিং আপডেট করা যায়নি।'));
    } finally {
      setIsSavingEmailInvoice(false);
    }
  };

  const handleSendTestInvoiceEmail = async () => {
    if (!testInvoiceEmail.trim()) {
      toast.error(isEn ? 'Enter a test email address first.' : 'টেস্ট করার জন্য একটি ইমেইল ঠিকানা লিখুন।');
      return;
    }
    try {
      setIsTestingEmailInvoice(true);
      const res = await api.settings.testEmail(testInvoiceEmail.trim());
      toast.success(res.detail || (isEn ? 'Test invoice email sent!' : 'টেস্ট ইনভয়েস ইমেইল পাঠানো হয়েছে!'));
    } catch (err: any) {
      toast.error(err?.message || (isEn ? 'Failed to send test email.' : 'টেস্ট ইমেইল পাঠানো যায়নি।'));
    } finally {
      setIsTestingEmailInvoice(false);
    }
  };

  // 0.3 Weighted Average Cost (WAC) Dynamic Toggle State
  const [isSavingWac, setIsSavingWac] = useState(false);
  const wacEnabled = shopSettings?.weighted_average_cost_enabled !== false;

  const handleToggleWac = async () => {
    const nextVal = !wacEnabled;
    try {
      setIsSavingWac(true);
      await updateSettings({ weighted_average_cost_enabled: nextVal });
      toast.success(nextVal ? t('settings.wacEnabledToast') : t('settings.wacDisabledToast'));
    } catch (err: any) {
      toast.error(err?.message || t('settings.wacUpdateError'));
    } finally {
      setIsSavingWac(false);
    }
  };

  const smsEnabled = smsDraft.sms_enabled ?? shopSettings?.sms_enabled ?? false;
  const smsProvider = smsDraft.sms_provider ?? shopSettings?.sms_provider ?? 'bulksmsbd';
  const smsApiKey = smsDraft.sms_api_key ?? shopSettings?.sms_api_key ?? '';
  const smsSenderId = smsDraft.sms_sender_id ?? shopSettings?.sms_sender_id ?? '';
  const smsCustomUrl = smsDraft.sms_custom_url ?? shopSettings?.sms_custom_url ?? '';
  const smsTemplate =
    smsDraft.sms_template ??
    shopSettings?.sms_template ??
    t('settings.defaultSmsTemplate');

  const handleSaveSmsSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsSavingSms(true);
      await updateSettings({
        sms_enabled: smsEnabled,
        sms_provider: smsProvider,
        sms_api_key: smsApiKey.trim(),
        sms_sender_id: smsSenderId.trim(),
        sms_custom_url: smsCustomUrl.trim(),
        sms_template: smsTemplate.trim(),
      });
      setSmsDraft({});
      toast.success(t('settings.smsSavedToast'));
    } catch (err: any) {
      toast.error(err?.message || t('settings.smsSaveError'));
    } finally {
      setIsSavingSms(false);
    }
  };

  const handleSendTestSms = async () => {
    if (!testSmsPhone.trim()) {
      toast.error(t('settings.smsTestPhoneRequired'));
      return;
    }
    try {
      setIsTestingSms(true);
      await updateSettings({
        sms_enabled: smsEnabled,
        sms_provider: smsProvider,
        sms_api_key: smsApiKey.trim(),
        sms_sender_id: smsSenderId.trim(),
        sms_custom_url: smsCustomUrl.trim(),
        sms_template: smsTemplate.trim(),
      });
      const res = await api.settings.testSms(testSmsPhone.trim());
      toast.success(res.detail || t('settings.smsTestSent'));
    } catch (err: any) {
      toast.error(err?.message || t('settings.smsTestError'));
    } finally {
      setIsTestingSms(false);
    }
  };

  const shopBusinessName = shopDraft.business_name ?? shopSettings?.business_name ?? '';
  const shopPhone = shopDraft.phone ?? shopSettings?.phone ?? '';
  const shopEmail = shopDraft.email ?? shopSettings?.email ?? '';
  const shopAddress = shopDraft.address ?? shopSettings?.address ?? '';
  const shopReceiptFooter = shopDraft.receipt_footer ?? shopSettings?.receipt_footer ?? '';

  const handleSaveShopSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shopBusinessName.trim()) {
      toast.error(t('settings.shopNameRequired'));
      return;
    }
    try {
      setIsSavingShop(true);
      await updateSettings({
        business_name: shopBusinessName.trim(),
        phone: shopPhone.trim(),
        email: shopEmail.trim(),
        address: shopAddress.trim(),
        receipt_footer: shopReceiptFooter.trim(),
      });
      setShopDraft({});
      toast.success(t('settings.shopSavedToast'));
    } catch (err: any) {
      console.error(err);
      toast.error(err?.message || t('settings.shopSaveError'));
    } finally {
      setIsSavingShop(false);
    }
  };

  // 0.5 Partners Management State
  const [partners, setPartners] = useState<PartyData[]>([]);
  const [partnersLoading, setPartnersLoading] = useState(false);
  const [partnerName, setPartnerName] = useState('');
  const [partnerPhone, setPartnerPhone] = useState('');
  const [isSavingPartner, setIsSavingPartner] = useState(false);

  const loadPartners = useCallback(async () => {
    if (!token) return;
    try {
      setPartnersLoading(true);
      const list = await api.parties.list({ party_type: 'partner' });
      setPartners(Array.isArray(list) ? list : []);
    } catch (err) {
      console.error('Error loading partners:', err);
    } finally {
      setPartnersLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    api.parties
      .list({ party_type: 'partner' })
      .then((list) => {
        if (!cancelled) setPartners(Array.isArray(list) ? list : []);
      })
      .catch((err) => {
        console.error('Error loading partners:', err);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const handleAddPartner = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = partnerName.trim();
    const cleanPhone = toEnglishDigits(partnerPhone).trim();
    if (!cleanName) {
      toast.error(t('settings.partnerNameRequired'));
      return;
    }
    if (!cleanPhone) {
      toast.error(t('settings.partnerPhoneRequired'));
      return;
    }
    try {
      setIsSavingPartner(true);
      await api.parties.create({
        party_type: 'partner',
        name: cleanName,
        phone: cleanPhone,
      });
      toast.success(t('settings.partnerAddedToast'));
      setPartnerName('');
      setPartnerPhone('');
      await loadPartners();
    } catch (err: any) {
      console.error(err);
      toast.error(err?.message || t('settings.partnerAddError'));
    } finally {
      setIsSavingPartner(false);
    }
  };

  const handleDeletePartner = async (p: PartyData) => {
    if (!p.id) return;
    try {
      await api.parties.delete(p.id);
      toast.success(t('settings.partnerDeletedToast', { name: p.name }));
      await loadPartners();
    } catch (err: any) {
      console.error(err);
      toast.error(t('settings.partnerDeleteError'));
    }
  };

  // 1. Current User Profile State
  const [syncedUser, setSyncedUser] = useState<typeof currentUser>(currentUser);
  const [profileName, setProfileName] = useState(currentUser?.full_name || currentUser?.first_name || '');
  const [profilePhone, setProfilePhone] = useState(currentUser?.phone || '');
  const [profileEmail, setProfileEmail] = useState(currentUser?.email || '');
  const [profileAvatar, setProfileAvatar] = useState<string>(currentUser?.avatar || '');
  const [profileNewPassword, setProfileNewPassword] = useState('');
  const [profileConfirmPassword, setProfileConfirmPassword] = useState('');
  const [showProfilePassword, setShowProfilePassword] = useState(false);
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Sync profile state when currentUser updates (without setState inside useEffect)
  if (currentUser !== syncedUser) {
    setSyncedUser(currentUser);
    if (currentUser) {
      setProfileName(currentUser.full_name || currentUser.first_name || '');
      setProfilePhone(currentUser.phone || '');
      setProfileEmail(currentUser.email || '');
      setProfileAvatar(currentUser.avatar || '');
    }
  }

  // Image upload and resize handler (Max 300x300, JPEG 85% for lightweight base64 storage)
  const handleAvatarFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error(t('settings.avatarInvalidType'));
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error(t('settings.avatarTooLarge'));
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new (window as any).Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_DIM = 300;
        let width = img.width;
        let height = img.height;
        if (width > height) {
          if (width > MAX_DIM) {
            height *= MAX_DIM / width;
            width = MAX_DIM;
          }
        } else {
          if (height > MAX_DIM) {
            width *= MAX_DIM / height;
            height = MAX_DIM;
          }
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        setProfileAvatar(dataUrl);
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();

    if (profileNewPassword && profileNewPassword !== profileConfirmPassword) {
      toast.error(t('settings.passwordMismatch'));
      return;
    }

    try {
      setIsUpdatingProfile(true);
      const payload: any = {
        full_name: profileName.trim(),
        phone: toEnglishDigits(profilePhone).trim(),
        email: profileEmail.trim(),
        avatar: profileAvatar || ''
      };
      if (profileNewPassword.trim()) {
        payload.password = profileNewPassword.trim();
      }

      await api.auth.updateProfile(payload);
      await refreshUser();
      setProfileNewPassword('');
      setProfileConfirmPassword('');
      toast.success(t('settings.profileSavedToast'));
    } catch (err: any) {
      console.error(err);
      toast.error(err?.message || t('settings.profileSaveError'));
    } finally {
      setIsUpdatingProfile(false);
    }
  };

  // 2. Commission Approval Password State (for Admin)
  const [commissionPin, setCommissionPin] = useState<string>('1234');
  const [showCommissionPin, setShowCommissionPin] = useState(false);
  const [isSavingPin, setIsSavingPin] = useState(false);

  // 2.1 Waive Approval Password State (for Admin)
  const [waivePin, setWaivePin] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('waive_pin') || '1234';
    }
    return '1234';
  });
  const [showWaivePin, setShowWaivePin] = useState(false);
  const [isSavingWaivePin, setIsSavingWaivePin] = useState(false);

  useEffect(() => {
    api.settings.get().then(data => {
      const localPin = typeof window !== 'undefined' ? localStorage.getItem('commission_pin') : null;
      setCommissionPin(data.commission_pin || localPin || '1234');
    }).catch(() => {
      const localPin = typeof window !== 'undefined' ? localStorage.getItem('commission_pin') : null;
      if (localPin) setCommissionPin(localPin);
    });
  }, []);

  const handleSaveWaivePin = () => {
    try {
      setIsSavingWaivePin(true);
      const pinVal = toEnglishDigits(waivePin || '1234').trim();
      if (typeof window !== 'undefined') {
        localStorage.setItem('waive_pin', pinVal);
        window.dispatchEvent(new CustomEvent('waivePinUpdated', { detail: pinVal }));
      }
      setWaivePin(pinVal);
      toast.success(t('settings.waivePinSavedToast'));
    } catch (err) {
      toast.error(t('settings.waivePinSaveError'));
    } finally {
      setIsSavingWaivePin(false);
    }
  };

  const handleSaveCommissionPin = async () => {
    try {
      setIsSavingPin(true);
      const pinVal = toEnglishDigits(commissionPin || '1234').trim();
      if (typeof window !== 'undefined') {
        localStorage.setItem('commission_pin', pinVal);
        window.dispatchEvent(new CustomEvent('commissionPinUpdated', { detail: pinVal }));
      }
      await updateSettings({ commission_pin: pinVal });
      setCommissionPin(pinVal);
      toast.success(t('settings.commissionPinSavedToast'));
    } catch (err) {
      toast.error(t('settings.commissionPinSaveError'));
    } finally {
      setIsSavingPin(false);
    }
  };

  // 3. User Management State (for Admin)
  const [usersList, setUsersList] = useState<UserData[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserData | null>(null);
  
  const [formData, setFormData] = useState({
    username: '',
    password: '',
    full_name: '',
    phone: '',
    email: '',
    role: 'manager' as 'admin' | 'manager' | 'staff',
    avatar: '',
    is_active: true
  });
  const [isSubmittingUser, setIsSubmittingUser] = useState(false);
  const [showModalPassword, setShowModalPassword] = useState(false);
  const [deletingUserId, setDeletingUserId] = useState<number | null>(null);
  const modalFileInputRef = useRef<HTMLInputElement | null>(null);

  // Load Users if Admin and authenticated
  const fetchUsers = useCallback(async () => {
    if (!isAdmin || !token) return;
    try {
      setUsersLoading(true);
      const list = await api.auth.users.list();
      const raw = Array.isArray(list) ? list : [];
      // Filter out hidden developer user from UI list
      setUsersList(raw.filter(u => u.username !== 'developer' && u.role !== 'developer'));
    } catch (err) {
      console.error('Error loading users:', err);
    } finally {
      setUsersLoading(false);
    }
  }, [isAdmin, token]);

  useEffect(() => {
    let isMounted = true;
    if (isAdmin && token) {
      api.auth.users.list().then(list => {
        if (isMounted) {
          const raw = Array.isArray(list) ? list : [];
          setUsersList(raw.filter(u => u.username !== 'developer' && u.role !== 'developer'));
        }
      }).catch(() => {});
    }
    return () => {
      isMounted = false;
    };
  }, [isAdmin, token]);

  const handleToggleUserActive = async (u: UserData) => {
    if (currentUser?.id === u.id) {
      toast.error(t('settings.cannotDeactivateSelf'));
      return;
    }
    const nextActive = u.is_active === false ? true : false;
    try {
      await api.auth.users.update(u.id, { is_active: nextActive });
      toast.success(t('settings.userAccessUpdated', {
        name: u.full_name || u.email || u.username,
        status: nextActive ? t('settings.statusActiveLabel') : t('settings.statusInactiveLabel'),
      }));
      fetchUsers();
    } catch (err: any) {
      toast.error(err.message || t('settings.accessStatusChangeError'));
    }
  };

  const handleOpenAddUser = () => {
    setEditingUser(null);
    setShowModalPassword(false);
    setFormData({
      username: '',
      password: '',
      full_name: '',
      phone: '',
      email: '',
      role: 'manager',
      avatar: '',
      is_active: true
    });
    setIsUserModalOpen(true);
  };

  const handleOpenEditUser = (u: UserData) => {
    setEditingUser(u);
    setShowModalPassword(false);
    setFormData({
      username: u.username || '',
      password: '',
      full_name: u.full_name || '',
      phone: u.phone || '',
      email: u.email || '',
      role: (u.role === 'admin' || (u.role as string) === 'developer') ? 'admin' : (u.role === 'manager' ? 'manager' : 'staff'),
      avatar: u.avatar || '',
      is_active: u.is_active !== false
    });
    setIsUserModalOpen(true);
  };

  const handleModalAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new (window as any).Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_DIM = 300;
        let width = img.width;
        let height = img.height;
        if (width > height) {
          if (width > MAX_DIM) {
            height *= MAX_DIM / width;
            width = MAX_DIM;
          }
        } else {
          if (height > MAX_DIM) {
            width *= MAX_DIM / height;
            height = MAX_DIM;
          }
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        setFormData(prev => ({ ...prev, avatar: dataUrl }));
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = formData.email.trim().toLowerCase();
    const cleanUsername = formData.username.trim();

    if (!cleanEmail && !cleanUsername) {
      toast.error(t('settings.emailOrUsernameRequired'));
      return;
    }
    if (!editingUser && !formData.password.trim()) {
      toast.error(t('settings.passwordRequired'));
      return;
    }

    try {
      setIsSubmittingUser(true);
      if (editingUser) {
        const payload: any = {
          username: cleanUsername || cleanEmail.split('@')[0],
          full_name: formData.full_name.trim(),
          phone: toEnglishDigits(formData.phone).trim(),
          email: cleanEmail,
          role: formData.role,
          avatar: formData.avatar,
          is_active: formData.is_active
        };
        if (formData.password.trim()) {
          payload.password = formData.password.trim();
        }
        await api.auth.users.update(editingUser.id, payload);
        toast.success(t('settings.userUpdatedToast', { name: formData.full_name || cleanEmail || cleanUsername }));
      } else {
        await api.auth.users.create({
          username: cleanUsername || cleanEmail.split('@')[0],
          password: formData.password.trim(),
          full_name: formData.full_name.trim(),
          phone: toEnglishDigits(formData.phone).trim(),
          email: cleanEmail,
          role: formData.role,
          avatar: formData.avatar,
          is_active: formData.is_active
        });
        toast.success(t('settings.userCreatedToast', { name: cleanEmail || cleanUsername }));
      }
      setIsUserModalOpen(false);
      fetchUsers();
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || t('settings.userSaveError'));
    } finally {
      setIsSubmittingUser(false);
    }
  };

  const handleDeleteUser = async (userId: number, userName: string) => {
    if (currentUser?.id === userId) {
      toast.error(t('settings.cannotDeleteSelf'));
      return;
    }
    if (!confirm(t('settings.confirmDeleteUser', { name: userName }))) {
      return;
    }

    try {
      setDeletingUserId(userId);
      await api.auth.users.delete(userId);
      toast.success(t('settings.userDeletedToast'));
      fetchUsers();
    } catch (err: any) {
      toast.error(err.message || t('settings.userDeleteError'));
    } finally {
      setDeletingUserId(null);
    }
  };

  const getRoleBadge = (role: string) => {
    switch (role) {
      case 'developer':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-purple-100 text-purple-900 border border-purple-200">
            {t('settings.roleBadgeDeveloper')}
          </span>
        );
      case 'admin':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-900 border border-amber-200">
            {t('settings.roleBadgeAdmin')}
          </span>
        );
      case 'manager':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-900 border border-emerald-200">
            {t('settings.roleBadgeManager')}
          </span>
        );
      case 'staff':
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-100 text-blue-900 border border-blue-200">
            {t('settings.roleBadgeStaff')}
          </span>
        );
    }
  };

  return (
    <Shell>
      <div className={cn('max-w-5xl mx-auto space-y-5 sm:space-y-8 pb-12', isEn ? 'font-sans' : 'font-bengali')} data-no-bangla="true">
        <div>
          <h2 className="text-xl sm:text-3xl font-black text-slate-900 flex items-center gap-2 sm:gap-2.5">
            <SettingsIcon className="w-6 h-6 sm:w-7 sm:h-7 text-indigo-600 shrink-0" />
            {t('settings.pageTitle')}
          </h2>
          <p className="text-slate-500 text-xs sm:text-sm font-semibold mt-1">
            {t('settings.pageSubtitle')}
          </p>
        </div>

        {/* 0. LANGUAGE & LOCALIZATION CARD (ACCESSIBLE TO ALL ROLES) */}
        <LanguageSettingsCard isAdmin={isAdmin} />

        {/* 1. MY PROFILE SETTINGS CARD (ACCESSIBLE TO ADMIN, MANAGER, STAFF, DEVELOPER) */}
        <Card className="border-slate-200 shadow-sm rounded-3xl overflow-hidden bg-white">
          <CardHeader className="bg-gradient-to-r from-indigo-50/70 via-slate-50 to-purple-50/50 border-b border-slate-100 py-5 px-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2.5 text-lg font-black text-slate-900">
                  <User className="w-5 h-5 text-indigo-600" />
                  {t('settings.profileCardTitle')}
                </CardTitle>
                <CardDescription className="text-xs text-slate-500 font-semibold mt-0.5">
                  {t('settings.profileCardDesc')}
                </CardDescription>
              </div>

              {currentUser && (
                <div className="self-start sm:self-auto">
                  {getRoleBadge(currentUser.role)}
                </div>
              )}
            </div>
          </CardHeader>

          <CardContent className="p-6">
            <form onSubmit={handleSaveProfile} className="space-y-6">
              
              {/* Profile Avatar / Image Section */}
              <div className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200/80 flex flex-col sm:flex-row sm:items-center gap-5">
                <div className="relative group shrink-0 self-center sm:self-auto">
                  <div className="w-24 h-24 rounded-2xl border-2 border-indigo-200 overflow-hidden bg-white shadow-md flex items-center justify-center text-slate-300">
                    {profileAvatar ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img src={profileAvatar} alt="Avatar" className="w-full h-full object-cover" />
                    ) : (
                      <div className="flex flex-col items-center justify-center text-slate-400">
                        <User className="w-10 h-10 stroke-[1.5]" />
                        <span className="text-[10px] font-bold mt-1 text-slate-400">{t('settings.noPhoto')}</span>
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="absolute -bottom-2 -right-2 w-8 h-8 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white flex items-center justify-center shadow-lg transition-transform hover:scale-105 cursor-pointer"
                    title={t('settings.changePhotoTitle')}
                  >
                    <Camera className="w-4 h-4" />
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarFileChange}
                    className="hidden"
                  />
                </div>

                <div className="space-y-2 text-center sm:text-left flex-1">
                  <div>
                    <h3 className="text-base font-black text-slate-900 flex items-center justify-center sm:justify-start gap-2">
                      <span>{profileName || currentUser?.username || t('settings.userProfileFallback')}</span>
                      {currentUser?.username && (
                        <span className="text-xs font-mono font-bold text-slate-500">@{currentUser.username}</span>
                      )}
                    </h3>
                    <p className="text-xs text-slate-500 font-medium mt-0.5">
                      {t('settings.avatarHelperText')}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => fileInputRef.current?.click()}
                      className="rounded-xl text-xs font-bold gap-1.5 h-8 border-indigo-200 text-indigo-700 hover:bg-indigo-50 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>{t('settings.uploadPhotoBtn')}</span>
                    </Button>

                    {profileAvatar && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setProfileAvatar('')}
                        className="rounded-xl text-xs font-bold gap-1.5 h-8 text-rose-600 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{t('settings.removePhotoBtn')}</span>
                      </Button>
                    )}
                  </div>
                </div>
              </div>

              {/* Personal Information Inputs */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="font-bold text-xs text-slate-700 flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-slate-500" />
                    <span>{t('settings.fullNameLabel')}</span>
                  </Label>
                  <Input
                    value={profileName}
                    onChange={(e) => setProfileName(e.target.value)}
                    placeholder={t('settings.fullNamePlaceholder')}
                    data-no-bangla="true"
                    className="font-bold rounded-xl no-bangla"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="font-bold text-xs text-slate-700 flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-slate-500" />
                    <span>{t('settings.mobileLabel')}</span>
                  </Label>
                  <Input
                    value={profilePhone}
                    onChange={(e) => setProfilePhone(e.target.value)}
                    placeholder="01712-XXXXXX"
                    data-no-bangla="true"
                    className="font-bold rounded-xl font-mono text-xs no-bangla"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="font-bold text-xs text-slate-700 flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-slate-500" />
                    <span>{t('settings.emailLabel')}</span>
                  </Label>
                  <Input
                    type="email"
                    value={profileEmail}
                    onChange={(e) => setProfileEmail(e.target.value)}
                    placeholder="example@gmail.com"
                    data-no-bangla="true"
                    name="email"
                    className="font-bold rounded-xl font-mono text-xs no-bangla"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="font-bold text-xs text-slate-700 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-slate-500" />
                    <span>{t('settings.usernameAutoLabel')}</span>
                  </Label>
                  <Input
                    value={currentUser?.username || ''}
                    disabled
                    data-no-bangla="true"
                    className="font-bold rounded-xl font-mono text-xs bg-slate-100 text-slate-600 cursor-not-allowed no-bangla"
                  />
                </div>
              </div>

              {/* Password Change Subsection */}
              <div className="p-4 rounded-2xl bg-amber-50/60 border border-amber-200/80 space-y-3">
                <div className="flex items-center justify-between">
                  <Label className="font-black text-xs text-amber-950 flex items-center gap-1.5">
                    <KeyRound className="w-4 h-4 text-amber-600" />
                    {t('settings.changePasswordTitle')}
                  </Label>
                  <span className="text-[10px] font-bold text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full">
                    {t('settings.leaveBlankHint')}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                  <div className="space-y-1.5">
                    <Label className="font-bold text-xs text-slate-700 flex items-center justify-between">
                      <span>{t('settings.newPasswordLabel')}</span>
                      <span className="text-[10px] text-slate-400 font-normal">English (EN)</span>
                    </Label>
                    <div className="relative">
                      <Input
                        type={showProfilePassword ? "text" : "password"}
                        value={profileNewPassword}
                        onChange={(e) => setProfileNewPassword(e.target.value)}
                        placeholder={t('settings.newPasswordPlaceholder')}
                        data-no-bangla="true"
                        name="password"
                        autoComplete="new-password"
                        className="font-mono font-bold rounded-xl pr-10 text-xs bg-white border-amber-300 no-bangla"
                      />
                      <button
                        type="button"
                        onClick={() => setShowProfilePassword(!showProfilePassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                        title={showProfilePassword ? t('settings.hidePasswordTitle') : t('settings.showPasswordTitle')}
                      >
                        {showProfilePassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="font-bold text-xs text-slate-700 flex items-center justify-between">
                      <span>{t('settings.confirmPasswordLabel')}</span>
                      <span className="text-[10px] text-slate-400 font-normal">English (EN)</span>
                    </Label>
                    <Input
                      type={showProfilePassword ? "text" : "password"}
                      value={profileConfirmPassword}
                      onChange={(e) => setProfileConfirmPassword(e.target.value)}
                      placeholder={t('settings.confirmPasswordPlaceholder')}
                      data-no-bangla="true"
                      name="password"
                      autoComplete="new-password"
                      className="font-mono font-bold rounded-xl text-xs bg-white border-amber-300 no-bangla"
                    />
                  </div>
                </div>
              </div>

              {/* Submit Button */}
              <div className="flex justify-end pt-2">
                <Button
                  type="submit"
                  disabled={isUpdatingProfile}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-7 h-10 rounded-xl shadow-xs flex items-center gap-2 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isUpdatingProfile ? t('settings.savingText') : t('settings.updateProfileBtn')}</span>
                </Button>
              </div>

            </form>
          </CardContent>
        </Card>

        {/* 1.5 SHOP / BUSINESS INFO CARD (ADMIN ONLY) */}
        {isAdmin && (
          <Card className="border-emerald-200/80 shadow-sm rounded-2xl overflow-hidden bg-white">
            <CardHeader className="bg-emerald-50/70 border-b border-emerald-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-xs">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <CardTitle className="text-base font-black text-slate-800">{t('settings.shopInfoTitle')}</CardTitle>
                  <CardDescription className="text-xs text-slate-600 font-medium">
                    {t('settings.shopCardDesc')}
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-6">
              <form onSubmit={handleSaveShopSettings} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="font-bold text-xs text-slate-700">{t('settings.shopNameLabel')} <span className="text-rose-500">*</span></Label>
                    <Input
                      value={shopBusinessName}
                      onChange={(e) => setShopDraft(prev => ({ ...prev, business_name: e.target.value }))}
                      placeholder={t('settings.shopNamePlaceholder')}
                      required
                      className="font-bold rounded-xl bg-slate-50/60"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="font-bold text-xs text-slate-700">{t('settings.shopPhoneLabel')}</Label>
                    <Input
                      value={shopPhone}
                      onChange={(e) => setShopDraft(prev => ({ ...prev, phone: e.target.value }))}
                      placeholder={formatDigits('01700-000000')}
                      className="font-bold rounded-xl bg-slate-50/60"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="font-bold text-xs text-slate-700">{t('settings.shopEmailLabel')}</Label>
                    <Input
                      type="email"
                      value={shopEmail}
                      onChange={(e) => setShopDraft(prev => ({ ...prev, email: e.target.value }))}
                      placeholder="info@example.com"
                      data-no-bangla="true"
                      className="font-mono rounded-xl bg-slate-50/60 no-bangla"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="font-bold text-xs text-slate-700">{t('settings.shopAddressLabel')}</Label>
                    <Input
                      value={shopAddress}
                      onChange={(e) => setShopDraft(prev => ({ ...prev, address: e.target.value }))}
                      placeholder={t('settings.shopAddressPlaceholder')}
                      className="font-medium rounded-xl bg-slate-50/60"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label className="font-bold text-xs text-slate-700">{t('settings.receiptFooterLabel')}</Label>
                  <Input
                    value={shopReceiptFooter}
                    onChange={(e) => setShopDraft(prev => ({ ...prev, receipt_footer: e.target.value }))}
                    placeholder={t('settings.receiptFooterPlaceholder')}
                    className="font-medium rounded-xl bg-slate-50/60"
                  />
                </div>
                <div className="flex justify-end pt-2">
                  <Button
                    type="submit"
                    disabled={isSavingShop}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-7 h-10 rounded-xl shadow-xs flex items-center gap-2 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{isSavingShop ? t('settings.savingText') : t('settings.saveShopBtn')}</span>
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        {/* 1.15 WEIGHTED AVERAGE COST (WAC) DYNAMIC TOGGLE CARD */}
        {isAdmin && (
          <Card className="border-slate-200 shadow-sm rounded-3xl overflow-hidden bg-white">
            <CardHeader className="bg-indigo-50/70 border-b border-indigo-100 py-4 px-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <CardTitle className="flex items-center gap-2 text-base font-black text-slate-900">
                  <Calculator className="w-5 h-5 text-indigo-600" />
                  {t('settings.wacCardTitle')}
                </CardTitle>
                <button
                  type="button"
                  disabled={isSavingWac}
                  onClick={handleToggleWac}
                  className={cn(
                    "px-4 py-1.5 rounded-full text-xs font-black transition-all cursor-pointer border self-start sm:self-auto disabled:opacity-60",
                    wacEnabled
                      ? "bg-emerald-600 text-white border-emerald-700 shadow-xs hover:bg-emerald-700"
                      : "bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200"
                  )}
                >
                  {isSavingWac
                    ? t('settings.updatingText')
                    : wacEnabled
                      ? t('settings.wacOnBadge')
                      : t('settings.wacOffBadge')}
                </button>
              </div>
              <CardDescription className="text-xs text-slate-600 font-semibold mt-1">
                {wacEnabled ? t('settings.wacOnDesc') : t('settings.wacOffDesc')}
              </CardDescription>
            </CardHeader>
          </Card>
        )}

        {/* 1.2 AUTO CUSTOMER SMS SETTINGS CARD */}
        {isAdmin && (
          <Card className="border-slate-200 shadow-sm rounded-3xl overflow-hidden bg-white">
            <CardHeader className="bg-sky-50/70 border-b border-sky-100 py-4 px-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2 text-base font-black text-slate-900">
                  <MessageSquare className="w-5 h-5 text-sky-600" />
                  {t('settings.smsCardTitle')}
                </CardTitle>
                <button
                  type="button"
                  onClick={() => setSmsDraft(prev => ({ ...prev, sms_enabled: !smsEnabled }))}
                  className={cn(
                    "px-3.5 py-1.5 rounded-full text-xs font-black transition-all cursor-pointer border self-start sm:self-auto",
                    smsEnabled
                      ? "bg-emerald-600 text-white border-emerald-700 shadow-xs"
                      : "bg-slate-100 text-slate-600 border-slate-300"
                  )}
                >
                  {smsEnabled ? t('settings.smsOnBadge') : t('settings.smsOffBadge')}
                </button>
              </div>
              <CardDescription className="text-xs text-slate-500 font-semibold mt-0.5">
                {t('settings.smsCardDesc')}
              </CardDescription>
            </CardHeader>
            <CardContent className="p-6">
              <form onSubmit={handleSaveSmsSettings} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <Label className="font-bold text-xs text-slate-700">{t('settings.smsProviderLabel')}</Label>
                    <select
                      value={smsProvider}
                      onChange={(e) => setSmsDraft(prev => ({ ...prev, sms_provider: e.target.value }))}
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50/60 text-xs font-bold text-slate-900 outline-none focus:border-sky-500"
                    >
                      <option value="bulksmsbd">BulkSMSBD (bulksmsbd.net)</option>
                      <option value="greenweb">GreenWeb BD (bdbulksms.net)</option>
                      <option value="alphasms">Alpha SMS (sms.net.bd)</option>
                      <option value="custom_webhook">Custom Webhook URL</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="font-bold text-xs text-slate-700">{t('settings.smsApiKeyLabel')}</Label>
                    <Input
                      value={smsApiKey}
                      onChange={(e) => setSmsDraft(prev => ({ ...prev, sms_api_key: e.target.value }))}
                      placeholder={t('settings.smsApiKeyPlaceholder')}
                      className="font-mono text-xs rounded-xl bg-slate-50/60"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="font-bold text-xs text-slate-700">{t('settings.smsSenderIdLabel')}</Label>
                    <Input
                      value={smsSenderId}
                      onChange={(e) => setSmsDraft(prev => ({ ...prev, sms_sender_id: e.target.value }))}
                      placeholder={t('settings.smsSenderIdPlaceholder')}
                      className="font-mono text-xs rounded-xl bg-slate-50/60"
                    />
                  </div>
                </div>

                {smsProvider === 'custom_webhook' && (
                  <div className="space-y-1.5">
                    <Label className="font-bold text-xs text-slate-700">
                      {t('settings.smsWebhookLabel')}
                    </Label>
                    <Input
                      value={smsCustomUrl}
                      onChange={(e) => setSmsDraft(prev => ({ ...prev, sms_custom_url: e.target.value }))}
                      placeholder="https://example.com/api/send?to={phone}&msg={message}&key={api_key}"
                      className="font-mono text-xs rounded-xl bg-slate-50/60"
                    />
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label className="font-bold text-xs text-slate-700">
                    {t('settings.smsTemplateLabel')}
                  </Label>
                  <textarea
                    rows={3}
                    value={smsTemplate}
                    onChange={(e) => setSmsDraft(prev => ({ ...prev, sms_template: e.target.value }))}
                    className="w-full p-3 rounded-xl border border-slate-200 bg-slate-50/60 text-xs font-medium text-slate-900 outline-none focus:border-sky-500"
                  />
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
                  <div className="flex items-center gap-2 flex-1 max-w-sm">
                    <Input
                      value={testSmsPhone}
                      onChange={(e) => setTestSmsPhone(e.target.value)}
                      placeholder={t('settings.testPhonePlaceholder')}
                      className="font-mono text-xs rounded-xl bg-slate-50/60 h-9"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      disabled={isTestingSms}
                      onClick={handleSendTestSms}
                      className="h-9 px-3 rounded-xl text-xs font-bold border-sky-300 text-sky-800 hover:bg-sky-50 shrink-0 cursor-pointer"
                    >
                      {isTestingSms ? t('settings.sendingText') : t('settings.testSmsBtn')}
                    </Button>
                  </div>

                  <Button
                    type="submit"
                    disabled={isSavingSms}
                    className="bg-sky-600 hover:bg-sky-700 text-white font-bold px-6 h-10 rounded-xl shadow-xs flex items-center gap-2 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{isSavingSms ? t('settings.savingText') : t('settings.saveSmsBtn')}</span>
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        {/* 1.4.5 AUTO-EMAIL INVOICE CARD (GMAIL / BREVO / SMTP) */}
        {isAdmin && (
          <Card className="border-slate-200 shadow-sm rounded-3xl overflow-hidden bg-white">
            <CardHeader className="bg-indigo-50/70 border-b border-indigo-100 py-4 px-4 sm:px-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2 text-base font-black text-slate-900">
                  <Mail className="w-5 h-5 text-indigo-600" />
                  {isEn ? 'Auto-Email Invoice (Gmail / Email)' : 'অটো-ইমেইল ইনভয়েস (Gmail / Email)'}
                </CardTitle>
                <button
                  type="button"
                  disabled={isSavingEmailInvoice}
                  onClick={handleToggleEmailInvoice}
                  className={cn(
                    "px-3.5 py-1.5 rounded-full text-xs font-black transition-all cursor-pointer border self-start sm:self-auto disabled:opacity-60",
                    emailInvoiceEnabled
                      ? "bg-emerald-600 text-white border-emerald-700 shadow-xs"
                      : "bg-slate-100 text-slate-600 border-slate-300"
                  )}
                >
                  {emailInvoiceEnabled
                    ? (isEn ? 'AUTO-EMAIL ON' : 'অটো-ইমেইল চালু')
                    : (isEn ? 'AUTO-EMAIL OFF' : 'অটো-ইমেইল বন্ধ')}
                </button>
              </div>
              <CardDescription className="text-xs text-slate-500 font-semibold mt-0.5">
                {isEn
                  ? 'When enabled, every new sales invoice or payment receipt is automatically emailed with the full itemized invoice to the customer’s saved email address.'
                  : 'চালু থাকলে নতুন বিক্রয় ইনভয়েস বা পেমেন্ট রসিদ তৈরি হলেই গ্রাহকের সেভ করা ইমেইলে (Gmail) পূর্ণাঙ্গ ইনভয়েসসহ অটোমেটিক ইমেইল চলে যাবে।'}
              </CardDescription>
            </CardHeader>
            <CardContent className="p-4 sm:p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2 flex-1 max-w-md">
                  <Input
                    type="email"
                    value={testInvoiceEmail}
                    onChange={(e) => setTestInvoiceEmail(e.target.value)}
                    placeholder={isEn ? 'Enter test Gmail (e.g. name@gmail.com)' : 'টেস্ট Gmail লিখুন (যেমন: name@gmail.com)'}
                    className="font-mono text-xs rounded-xl bg-slate-50/60 h-10 sm:h-9"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isTestingEmailInvoice}
                    onClick={handleSendTestInvoiceEmail}
                    className="h-10 sm:h-9 px-3.5 rounded-xl text-xs font-bold border-indigo-300 text-indigo-800 hover:bg-indigo-50 shrink-0 cursor-pointer"
                  >
                    {isTestingEmailInvoice
                      ? (isEn ? 'Sending...' : 'পাঠানো হচ্ছে...')
                      : (isEn ? 'Test Email' : 'টেস্ট ইমেইল')}
                  </Button>
                </div>
                <p className="text-[11px] font-semibold text-slate-500">
                  {isEn
                    ? 'Tip: Save the customer’s Gmail in Parties → Customers to deliver invoices automatically.'
                    : 'টিপস: কাস্টমার প্রোফাইলে ইমেইল সেভ থাকলেই অটো-ইমেইল যাবে।'}
                </p>
              </div>
            </CardContent>
          </Card>
        )}

        {/* 1.5 PARTNER MANAGEMENT CARD */}
        {isAdmin && (
          <Card className="border-slate-200 shadow-sm rounded-3xl overflow-hidden bg-white">
            <CardHeader className="bg-emerald-50/60 border-b border-emerald-100 py-4 px-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                <CardTitle className="flex items-center gap-2 text-base font-black text-slate-900">
                  <Users className="w-5 h-5 text-emerald-600" />
                  {t('settings.partnersCardTitle')}
                </CardTitle>
                <span className="text-[10px] font-mono font-bold bg-white text-emerald-900 px-2.5 py-0.5 rounded-full border border-emerald-300 self-start sm:self-auto">
                  {t('settings.totalPartnersBadge', { count: formatDigits(partners.length) })}
                </span>
              </div>
              <CardDescription className="text-xs text-slate-500 font-semibold mt-0.5">
                {t('settings.partnersCardDesc')}
              </CardDescription>
            </CardHeader>
            <CardContent className="p-6 space-y-5">
              <form onSubmit={handleAddPartner} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                <div className="md:col-span-5 space-y-1.5">
                  <Label className="font-bold text-xs text-slate-700">{t('settings.partnerNameLabel')}</Label>
                  <Input
                    value={partnerName}
                    onChange={(e) => setPartnerName(e.target.value)}
                    placeholder={t('settings.partnerNamePlaceholder')}
                    className="h-10 rounded-xl border-slate-200 font-semibold"
                  />
                </div>
                <div className="md:col-span-4 space-y-1.5">
                  <Label className="font-bold text-xs text-slate-700">{t('settings.partnerPhoneLabel')}</Label>
                  <Input
                    value={partnerPhone}
                    onChange={(e) => setPartnerPhone(e.target.value)}
                    placeholder={t('settings.partnerPhonePlaceholder')}
                    className="h-10 rounded-xl border-slate-200 font-semibold"
                  />
                </div>
                <div className="md:col-span-3">
                  <Button
                    type="submit"
                    disabled={isSavingPartner}
                    className="w-full h-10 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl gap-1.5 cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>{isSavingPartner ? t('settings.addingText') : t('settings.addPartnerBtn')}</span>
                  </Button>
                </div>
              </form>

              {/* Mobile Partners Cards (md:hidden) */}
              <div className="md:hidden space-y-2">
                {partnersLoading ? (
                  <div className="text-center py-6 text-xs text-slate-400 font-semibold">{t('settings.loadingPartners')}</div>
                ) : partners.length === 0 ? (
                  <div className="text-center py-6 text-xs text-slate-400 font-semibold border border-dashed border-slate-200 rounded-2xl">
                    {t('settings.noPartners')}
                  </div>
                ) : (
                  partners.map((p, idx) => (
                    <div
                      key={p.id || idx}
                      className="rounded-2xl bg-white border border-slate-200/90 border-l-4 border-l-emerald-500 p-3 shadow-2xs flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-bold text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded">#{formatDigits(idx + 1)}</span>
                          <p className="font-black text-slate-900 text-xs truncate">{p.name}</p>
                        </div>
                        <a href={`tel:${p.phone}`} className="font-mono text-[11px] font-semibold text-blue-700 hover:underline mt-0.5 inline-block">
                          {p.phone}
                        </a>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeletePartner(p)}
                        className="h-9 w-9 p-0 text-rose-600 hover:text-rose-700 hover:bg-rose-50 rounded-xl shrink-0 cursor-pointer"
                        title={t('settings.deletePartnerTitle')}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  ))
                )}
              </div>

              {/* Desktop Partners Table */}
              <div className="hidden md:block border border-slate-200 rounded-2xl overflow-x-auto">
                <Table>
                  <TableHeader className="bg-slate-50">
                    <TableRow className="text-xs">
                      <TableHead className="font-black text-slate-600 w-12 text-center">#</TableHead>
                      <TableHead className="font-black text-slate-600">{t('settings.thPartnerName')}</TableHead>
                      <TableHead className="font-black text-slate-600">{t('settings.thMobile')}</TableHead>
                      <TableHead className="font-black text-slate-600 text-right w-24">{t('settings.thAction')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {partnersLoading ? (
                      <TableRow>
                        <TableCell colSpan={4} className="text-center py-6 text-xs text-slate-400 font-semibold">
                          {t('settings.loadingPartners')}
                        </TableCell>
                      </TableRow>
                    ) : partners.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={4} className="text-center py-6 text-xs text-slate-400 font-semibold">
                          {t('settings.noPartners')}
                        </TableCell>
                      </TableRow>
                    ) : (
                      partners.map((p, idx) => (
                        <TableRow key={p.id || idx} className="text-xs">
                          <TableCell className="text-center font-bold text-slate-400">{formatDigits(idx + 1)}</TableCell>
                          <TableCell className="font-bold text-slate-900">{p.name}</TableCell>
                          <TableCell className="font-mono font-semibold text-slate-600">{p.phone}</TableCell>
                          <TableCell className="text-right">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDeletePartner(p)}
                              className="h-8 px-2 text-rose-600 hover:text-rose-700 hover:bg-rose-50 rounded-lg cursor-pointer"
                              title={t('settings.deletePartnerTitle')}
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        )}

        {/* 2. COMMISSION APPROVAL PIN CARD (ADMIN ONLY) */}
        {isAdmin && (
          <Card className="border-slate-200 shadow-sm rounded-3xl overflow-hidden bg-white">
            <CardHeader className="bg-amber-50/60 border-b border-amber-100 py-4 px-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                <CardTitle className="flex items-center gap-2 text-base font-black text-slate-900">
                  <Lock className="w-5 h-5 text-amber-600" />
                  {t('settings.commissionPinTitle')}
                </CardTitle>
                <span className="text-[10px] font-mono font-bold bg-white text-amber-900 px-2.5 py-0.5 rounded-full border border-amber-300 self-start sm:self-auto">
                  {t('settings.commissionPinBadge')}
                </span>
              </div>
              <CardDescription className="text-xs text-slate-500 font-semibold mt-0.5">
                {t('settings.commissionPinDesc')}
              </CardDescription>
            </CardHeader>
            <CardContent className="p-6 space-y-4">
              <div className="max-w-md space-y-2">
                <Label className="font-bold text-xs text-slate-700 flex items-center justify-between">
                  <span>{t('settings.securityPinLabel')}</span>
                  <span className="text-[10px] text-slate-400 font-normal">English (EN)</span>
                </Label>
                <div className="relative">
                  <Input
                    type={showCommissionPin ? "text" : "password"}
                    value={commissionPin}
                    onChange={(e) => setCommissionPin(e.target.value)}
                    placeholder={t('settings.pinPlaceholder')}
                    data-no-bangla="true"
                    name="pin"
                    autoComplete="off"
                    className="font-mono font-bold rounded-xl bg-white border-amber-300 pr-10 text-xs no-bangla"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCommissionPin(!showCommissionPin)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    title={showCommissionPin ? t('settings.hidePasswordTitle') : t('settings.showPasswordTitle')}
                  >
                    {showCommissionPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <p className="text-[11px] text-slate-500 font-medium">
                  {t('settings.pinSaveHint')}
                </p>
              </div>

              <div className="pt-2 flex justify-end">
                <Button 
                  type="button"
                  onClick={handleSaveCommissionPin} 
                  disabled={isSavingPin}
                  className="bg-amber-600 hover:bg-amber-700 text-white font-bold px-6 h-10 rounded-xl shadow-xs cursor-pointer"
                >
                  {isSavingPin ? t('settings.savingText') : t('settings.saveCommissionPinBtn')}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* 2.1 WAIVE APPROVAL PIN CARD (ADMIN ONLY) */}
        {isAdmin && (
          <Card className="border-slate-200 shadow-sm rounded-3xl overflow-hidden bg-white">
            <CardHeader className="bg-rose-50/60 border-b border-rose-100 py-4 px-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                <CardTitle className="flex items-center gap-2 text-base font-black text-slate-900">
                  <ShieldAlert className="w-5 h-5 text-rose-600" />
                  {t('settings.waivePinTitle')}
                </CardTitle>
                <span className="text-[10px] font-mono font-bold bg-white text-rose-900 px-2.5 py-0.5 rounded-full border border-rose-300 self-start sm:self-auto">
                  {t('settings.waivePinBadge')}
                </span>
              </div>
              <CardDescription className="text-xs text-slate-500 font-semibold mt-0.5">
                {t('settings.waivePinDesc')}
              </CardDescription>
            </CardHeader>
            <CardContent className="p-6 space-y-4">
              <div className="max-w-md space-y-2">
                <Label className="font-bold text-xs text-slate-700 flex items-center justify-between">
                  <span>{t('settings.waivePinLabel')}</span>
                  <span className="text-[10px] text-slate-400 font-normal">English (EN)</span>
                </Label>
                <div className="relative">
                  <Input
                    type={showWaivePin ? "text" : "password"}
                    value={waivePin}
                    onChange={(e) => setWaivePin(e.target.value)}
                    placeholder={t('settings.pinPlaceholder')}
                    data-no-bangla="true"
                    name="pin"
                    autoComplete="off"
                    className="font-mono font-bold rounded-xl bg-white border-rose-300 pr-10 text-xs no-bangla"
                  />
                  <button
                    type="button"
                    onClick={() => setShowWaivePin(!showWaivePin)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    title={showWaivePin ? t('settings.hidePasswordTitle') : t('settings.showPasswordTitle')}
                  >
                    {showWaivePin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <p className="text-[11px] text-slate-500 font-medium">
                  {t('settings.pinSaveHint')}
                </p>
              </div>

              <div className="pt-2 flex justify-end">
                <Button 
                  type="button"
                  onClick={handleSaveWaivePin} 
                  disabled={isSavingWaivePin}
                  className="bg-rose-600 hover:bg-rose-700 text-white font-bold px-6 h-10 rounded-xl shadow-xs cursor-pointer"
                >
                  {isSavingWaivePin ? t('settings.savingText') : t('settings.saveWaivePinBtn')}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* 3. USER & GMAIL ROLE MANAGEMENT CARD (ADMIN ONLY) */}
        {isAdmin && (
          <Card className="border-slate-200 shadow-sm rounded-3xl overflow-hidden bg-white">
            <CardHeader className="bg-slate-50/50 border-b border-slate-100 py-4 px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <CardTitle className="flex items-center gap-2 text-base font-black text-slate-800">
                  <Users className="w-5 h-5 text-blue-600" />
                  {t('settings.gmailUsersCardTitle')}
                </CardTitle>
                <CardDescription className="text-xs text-slate-500 font-semibold mt-0.5">
                  {t('settings.gmailUsersCardDesc')}
                </CardDescription>
              </div>

              <Button
                onClick={handleOpenAddUser}
                className="bg-blue-600 hover:bg-blue-700 text-white font-bold h-9 px-4 rounded-xl text-xs flex items-center gap-1.5 shadow-xs shrink-0 cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>{t('settings.addGmailAccessBtn')}</span>
              </Button>
            </CardHeader>

            {/* Mobile User Access Cards (md:hidden) */}
            <div className="md:hidden p-3 space-y-2.5 bg-slate-50/50">
              {usersLoading ? (
                <div className="py-10 text-center text-slate-400 font-bold text-xs">
                  {t('settings.loadingUsers')}
                </div>
              ) : usersList.length === 0 ? (
                <div className="py-10 text-center text-slate-400 font-bold text-xs bg-white rounded-2xl border border-dashed border-slate-200">
                  {t('settings.noUsersFound')}
                </div>
              ) : (
                usersList.map((u) => {
                  const isActive = u.is_active !== false;
                  return (
                    <div
                      key={u.id}
                      className={cn(
                        "rounded-2xl bg-white border border-slate-200/90 border-l-4 shadow-xs overflow-hidden",
                        isActive ? "border-l-emerald-500" : "border-l-rose-400"
                      )}
                    >
                      <div className="p-3.5 flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className={cn(
                            "w-9 h-9 rounded-xl flex items-center justify-center font-black text-sm shrink-0 border overflow-hidden",
                            isActive ? "bg-blue-50 border-blue-200 text-blue-700" : "bg-slate-100 border-slate-200 text-slate-400"
                          )}>
                            {u.avatar ? (
                              /* eslint-disable-next-line @next/next/no-img-element */
                              <img src={u.avatar} alt="Avatar" className="w-full h-full object-cover" />
                            ) : (
                              (u.full_name || u.email || u.username)[0]?.toUpperCase()
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="font-black text-slate-900 text-xs flex items-center gap-1.5 flex-wrap">
                              <span className="truncate">{u.full_name || u.username}</span>
                              {currentUser?.id === u.id && (
                                <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded font-bold">{t('settings.youBadge')}</span>
                              )}
                            </p>
                            <p className="text-[11px] text-indigo-600 font-mono font-bold truncate mt-0.5">
                              {u.email || `@${u.username}`}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleOpenEditUser(u)}
                            className="h-9 w-9 p-0 rounded-xl hover:bg-blue-50 text-slate-600 hover:text-blue-600 cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </Button>
                          {currentUser?.id !== u.id && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleDeleteUser(u.id, u.full_name || u.username)}
                              disabled={deletingUserId === u.id}
                              className="h-9 w-9 p-0 rounded-xl hover:bg-rose-50 text-slate-400 hover:text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          )}
                        </div>
                      </div>

                      <div className="bg-[#faf8f5] border-t border-slate-100 px-3.5 py-2 flex items-center justify-between gap-2">
                        <div>{getRoleBadge(u.role)}</div>
                        <button
                          type="button"
                          onClick={() => handleToggleUserActive(u)}
                          disabled={currentUser?.id === u.id}
                          className={cn(
                            "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold border transition-all cursor-pointer select-none",
                            isActive
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-rose-50 text-rose-700 border-rose-200"
                          )}
                        >
                          <span className={cn("w-1.5 h-1.5 rounded-full", isActive ? "bg-emerald-500" : "bg-rose-500")} />
                          <span>{isActive ? t('settings.statusActiveShort') : t('settings.statusInactiveShort')}</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <CardContent className="hidden md:block p-0 overflow-x-auto">
              <Table>
                <TableHeader className="bg-slate-50">
                  <TableRow>
                    <TableHead className="font-bold text-slate-600 text-xs py-3 px-6">{t('settings.thUserGmail')}</TableHead>
                    <TableHead className="font-bold text-slate-600 text-xs py-3 px-4">{t('settings.thAssignedRole')}</TableHead>
                    <TableHead className="font-bold text-slate-600 text-xs py-3 px-4 text-center">{t('settings.thAccessStatus')}</TableHead>
                    <TableHead className="font-bold text-slate-600 text-xs py-3 px-4">{t('settings.thMobile')}</TableHead>
                    <TableHead className="font-bold text-slate-600 text-xs py-3 px-6 text-right">{t('settings.thAction')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y divide-slate-100 text-xs font-semibold">
                  {usersLoading ? (
                    <TableRow>
                      <TableCell colSpan={5} className="py-12 text-center text-slate-400 font-bold">
                        {t('settings.loadingUsers')}
                      </TableCell>
                    </TableRow>
                  ) : usersList.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="py-12 text-center text-slate-400 font-bold">
                        {t('settings.noUsersFound')}
                      </TableCell>
                    </TableRow>
                  ) : (
                    usersList.map((u) => {
                      const isActive = u.is_active !== false;
                      return (
                        <TableRow key={u.id} className="hover:bg-slate-50/70 transition-colors">
                          <TableCell className="py-3.5 px-6">
                            <div className="flex items-center gap-3">
                              <div className={cn(
                                "w-9 h-9 rounded-xl flex items-center justify-center font-black text-sm shrink-0 border overflow-hidden",
                                isActive ? "bg-blue-50 border-blue-200 text-blue-700" : "bg-slate-100 border-slate-200 text-slate-400"
                              )}>
                                {u.avatar ? (
                                  /* eslint-disable-next-line @next/next/no-img-element */
                                  <img src={u.avatar} alt="Avatar" className="w-full h-full object-cover" />
                                ) : (
                                  (u.full_name || u.email || u.username)[0]?.toUpperCase()
                                )}
                              </div>
                              <div>
                                <p className="font-black text-slate-900 text-xs flex items-center gap-1.5">
                                  <span>{u.full_name || u.username}</span>
                                  {currentUser?.id === u.id && (
                                    <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded font-bold">{t('settings.youBadge')}</span>
                                  )}
                                </p>
                                {u.email ? (
                                  <p className="text-[11px] text-indigo-600 font-mono font-bold flex items-center gap-1 mt-0.5">
                                    <span>📧</span>
                                    <span>{u.email}</span>
                                  </p>
                                ) : (
                                  <p className="text-[11px] text-slate-400 font-mono">@{u.username}</p>
                                )}
                              </div>
                            </div>
                          </TableCell>

                          <TableCell className="py-3.5 px-4">
                            {getRoleBadge(u.role)}
                          </TableCell>

                          <TableCell className="py-3.5 px-4 text-center">
                            <button
                              type="button"
                              onClick={() => handleToggleUserActive(u)}
                              disabled={currentUser?.id === u.id}
                              title={currentUser?.id === u.id ? t('settings.cannotDisableSelfTitle') : (isActive ? t('settings.clickToDisableTitle') : t('settings.clickToEnableTitle'))}
                              className={cn(
                                "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all cursor-pointer select-none",
                                isActive
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100 hover:border-emerald-300 shadow-2xs"
                                  : "bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100 hover:border-rose-300"
                              )}
                            >
                              <span className={cn("w-1.5 h-1.5 rounded-full", isActive ? "bg-emerald-500" : "bg-rose-500")}></span>
                              <span>{isActive ? t('settings.statusActiveLabel') : t('settings.statusInactiveLabel')}</span>
                            </button>
                          </TableCell>

                          <TableCell className="py-3.5 px-4 font-mono text-slate-600">
                            {u.phone || '—'}
                          </TableCell>

                          <TableCell className="py-3.5 px-6 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => handleOpenEditUser(u)}
                                className="h-8 w-8 p-0 rounded-lg hover:bg-blue-50 text-slate-600 hover:text-blue-600 cursor-pointer"
                                title={t('settings.editInfoTitle')}
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </Button>

                              {currentUser?.id !== u.id && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => handleDeleteUser(u.id, u.full_name || u.username)}
                                  disabled={deletingUserId === u.id}
                                  className="h-8 w-8 p-0 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 cursor-pointer"
                                  title={t('settings.deleteUserTitle')}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}
      </div>

      {/* USER ADD / EDIT MODAL */}
      <Dialog open={isUserModalOpen} onOpenChange={setIsUserModalOpen}>
        <DialogContent className={cn("max-w-md rounded-2xl p-4 sm:p-6 bg-white", fontClass)} data-no-bangla="true">
          <DialogHeader>
            <DialogTitle className="text-xl font-black text-slate-900 flex items-center gap-2">
              {editingUser ? <Edit2 className="w-5 h-5 text-blue-600" /> : <UserPlus className="w-5 h-5 text-blue-600" />}
              <span>{editingUser ? t('settings.editUserModalTitle') : t('settings.addUserModalTitle')}</span>
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSubmitUser} className="space-y-4 pt-2">
            
            {/* Modal Avatar upload */}
            <div className="flex items-center gap-3.5 p-3 bg-slate-50 rounded-xl border border-slate-200">
              <div className="w-14 h-14 rounded-xl border border-slate-300 overflow-hidden bg-white flex items-center justify-center shrink-0">
                {formData.avatar ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img src={formData.avatar} alt="User Avatar" className="w-full h-full object-cover" />
                ) : (
                  <User className="w-6 h-6 text-slate-400" />
                )}
              </div>
              <div className="space-y-1 flex-1">
                <span className="text-xs font-bold text-slate-700 block">{t('settings.optionalPhotoLabel')}</span>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => modalFileInputRef.current?.click()}
                    className="h-7 text-[11px] font-bold rounded-lg border-slate-200"
                  >
                    <Upload className="w-3 h-3 mr-1" />
                    {t('settings.selectPhotoBtn')}
                  </Button>
                  {formData.avatar && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setFormData(prev => ({ ...prev, avatar: '' }))}
                      className="h-7 text-[11px] font-bold text-rose-600 hover:bg-rose-50"
                    >
                      {t('settings.removeShortBtn')}
                    </Button>
                  )}
                </div>
                <input
                  ref={modalFileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleModalAvatarChange}
                  className="hidden"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700 flex items-center justify-between">
                <span>{t('settings.authorizedGmailLabel')}</span>
                <span className="text-[10px] text-slate-400 font-normal">English (EN)</span>
              </Label>
              <Input
                type="email"
                required
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="staff@gmail.com"
                data-no-bangla="true"
                name="email"
                className="font-mono font-bold text-xs rounded-xl no-bangla"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700">{t('settings.staffFullNameLabel')}</Label>
              <Input
                value={formData.full_name}
                onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                placeholder={t('settings.staffFullNamePlaceholder')}
                data-no-bangla="true"
                className="font-bold text-xs rounded-xl no-bangla"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700">{t('settings.assignedRoleLabel')}</Label>
              <Select
                value={formData.role}
                onValueChange={(val: string | null) => { if (val === 'admin' || val === 'manager' || val === 'staff') setFormData({ ...formData, role: val }); }}
              >
                <SelectTrigger className="font-bold text-xs rounded-xl h-10">
                  <SelectValue placeholder={t('settings.selectRolePlaceholder')} />
                </SelectTrigger>
                <SelectContent className={cn(fontClass, "text-xs font-bold")}>
                  <SelectItem value="admin">{t('settings.roleOptionAdmin')}</SelectItem>
                  <SelectItem value="manager">{t('settings.roleOptionManager')}</SelectItem>
                  <SelectItem value="staff">{t('settings.roleOptionStaff')}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700 flex items-center justify-between">
                <span>{editingUser ? t('settings.modalEditPasswordLabel') : t('settings.modalNewPasswordLabel')}</span>
                <span className="text-[10px] text-slate-400 font-normal">English (EN)</span>
              </Label>
              <div className="relative">
                <Input
                  type={showModalPassword ? "text" : "password"}
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  placeholder={editingUser ? t('settings.modalEditPasswordPlaceholder') : t('settings.modalNewPasswordPlaceholder')}
                  required={!editingUser}
                  data-no-bangla="true"
                  name="password"
                  autoComplete="new-password"
                  className="font-mono font-bold text-xs rounded-xl pr-10 no-bangla"
                />
                <button
                  type="button"
                  onClick={() => setShowModalPassword(!showModalPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  title={showModalPassword ? t('settings.hidePasswordTitle') : t('settings.showPasswordTitle')}
                >
                  {showModalPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700">{t('settings.optionalMobileLabel')}</Label>
                <Input
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="01712-XXXXXX"
                  data-no-bangla="true"
                  className="font-bold text-xs rounded-xl font-mono no-bangla"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-slate-700 flex items-center justify-between">
                  <span>{t('settings.usernameLabel')}</span>
                  <span className="text-[10px] text-slate-400 font-normal">English (EN)</span>
                </Label>
                <Input
                  value={formData.username}
                  onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                  placeholder={t('settings.usernamePlaceholder')}
                  data-no-bangla="true"
                  name="username"
                  autoComplete="username"
                  className="font-mono font-bold text-xs rounded-xl text-slate-600 no-bangla"
                />
              </div>
            </div>

            {/* Active Status Checkbox */}
            <div className="pt-1">
              <label className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer transition-colors hover:bg-slate-100/70">
                <input
                  type="checkbox"
                  checked={formData.is_active}
                  onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                  className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 accent-blue-600 cursor-pointer"
                />
                <div>
                  <span className="font-bold text-xs text-slate-900 block">{t('settings.keepActiveTitle')}</span>
                  <span className="text-[11px] text-slate-500 font-medium">{t('settings.keepActiveDesc')}</span>
                </div>
              </label>
            </div>

            <DialogFooter className="flex flex-row justify-end gap-2 pt-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsUserModalOpen(false)}
                className="rounded-xl font-bold text-xs cursor-pointer"
              >
                {t('settings.cancelBtn')}
              </Button>
              <Button
                type="submit"
                disabled={isSubmittingUser}
                className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl cursor-pointer"
              >
                {isSubmittingUser ? t('settings.savingText') : editingUser ? t('settings.updateBtn') : t('settings.grantAccessBtn')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Shell>
  );
}
