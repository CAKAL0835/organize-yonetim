import React, { useEffect, useState } from 'react';
import { api, AuditRow, fmtDate } from '../lib/api';
import { auditLabel } from './labels';
import { Card, ErrorBox, PageTitle, Td, Th } from '../ui';

export default function AuditPage() {
  const [rows, setRows] = useState<AuditRow[]>([]);
  const [error, setError] = useState('');
  useEffect(() => {
    api.audit(200).then(setRows).catch((e: Error) => setError(e.message));
  }, []);

  return (
    <div>
      <PageTitle title="Denetim kaydı" hint="Yönetici hesaplarıyla yapılan tüm değişiklikler. Bu kayıt silinemez ya da düzenlenemez." />
      <ErrorBox message={error} />
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[800px]">
          <thead>
            <tr className="border-b border-ink-100"><Th>Zaman</Th><Th>Yönetici</Th><Th>İşlem</Th><Th>Hedef kullanıcı</Th><Th>Ayrıntı</Th></tr>
          </thead>
          <tbody>
            {rows.length === 0 && <tr><Td className="text-ink-300">Kayıt yok.</Td></tr>}
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-ink-100">
                <Td className="whitespace-nowrap">{fmtDate(r.created_at, true)}</Td>
                <Td>{r.admin_email}</Td>
                <Td>{auditLabel(r.action)}</Td>
                <Td>{r.target_email ?? '—'}</Td>
                <Td className="text-xs text-ink-400 max-w-[320px] truncate"><span title={JSON.stringify(r.detail)}>{JSON.stringify(r.detail)}</span></Td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
