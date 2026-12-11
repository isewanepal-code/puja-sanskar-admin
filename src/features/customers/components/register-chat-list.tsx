'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { SearchSelect } from '@/components/controls';
import { useToast } from '@/components/overlays';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { PhoneInput } from '@/components/ui/phone-input';
import { isApiError, uploadForm } from '@/lib/api';

const CHANNELS = ['WHATSAPP', 'VIBER', 'MESSENGER', 'PHONE'] as const;
const MOBILE = /^9[678]\d{8}$/;

// Staff save the photos a customer sent over chat; the list then follows the usual steps.
export function RegisterChatList({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations('listPhotos');
  const tc = useTranslations('resources.listRequests.channels');
  const tf = useTranslations('forms');
  const toast = useToast();
  const queryClient = useQueryClient();
  const [channel, setChannel] = useState<(typeof CHANNELS)[number]>('WHATSAPP');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [note, setNote] = useState('');
  const [photos, setPhotos] = useState<File[]>([]);

  const valid = name.trim().length > 0 && MOBILE.test(phone) && photos.length > 0;
  const close = () => {
    setName('');
    setPhone('');
    setNote('');
    setPhotos([]);
    onOpenChange(false);
  };

  const create = useMutation({
    mutationFn: () =>
      uploadForm(
        '/admin/list-requests',
        {
          channel,
          name: name.trim(),
          phone: `+977${phone}`,
          ...(note.trim() && { note: note.trim() }),
        },
        { field: 'photos', files: photos },
      ),
    onSuccess: async () => {
      toast.success(t('created'));
      await queryClient.invalidateQueries({ queryKey: ['listRequests'] });
      close();
    },
    onError: (error) => toast.error(isApiError(error) ? error.message : tf('failed')),
  });

  return (
    <Modal
      open={open}
      onOpenChange={(next) => (next ? onOpenChange(true) : close())}
      size="md"
      title={t('registerTitle')}
      description={t('registerNote')}
      footer={
        <>
          <Button variant="secondary" onClick={close}>
            {tf('cancel')}
          </Button>
          <Button onClick={() => create.mutate()} disabled={!valid || create.isPending}>
            {create.isPending ? tf('saving') : t('create')}
          </Button>
        </>
      }
    >
      <div className="grid gap-3">
        <label className="grid gap-1 text-sm font-medium">
          {t('channel')}
          <SearchSelect
            value={channel}
            required
            options={CHANNELS.map((value) => ({ value, label: tc(value) }))}
            aria-label={t('channel')}
            onChange={(value) => setChannel(value as (typeof CHANNELS)[number])}
          />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          {t('name')}
          <Input value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          {t('phone')}
          <PhoneInput value={phone} onChange={(e) => setPhone(e.target.value)} />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          {t('note')}
          <Input value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          {t('photos')}
          <input
            type="file"
            accept="image/*"
            multiple
            className="text-sm font-normal"
            onChange={(e) => setPhotos(Array.from(e.target.files ?? []).slice(0, 6))}
          />
          <span className="text-xs font-normal text-muted-foreground">
            {photos.length ? `${photos.length} · ` : ''}
            {t('photosHint')}
          </span>
        </label>
      </div>
    </Modal>
  );
}
