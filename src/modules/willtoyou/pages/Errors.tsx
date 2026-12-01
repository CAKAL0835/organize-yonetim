import React, { useEffect, useState } from 'react';
import { api, ClientError, fmtDate } from '../lib/api';
import { Card, ErrorBox, PageTitle, Td, Th } from '../ui';

export default function ErrorsPage() {
  const [rows, setRows] = useState<ClientError[]>([]);
  const [error, setError] = useState('');
  useEffect(() => {
    api.clientErrors(200).then(setRows).catch((e: Error) => setError(e.message));
  }, []);

  return (
    <div>
      <PageTitle title="Uygulama hataları" hint="Kullanıcıların telefonlarında beklenmedik şekilde oluşan hatalar. Kişisel veri içermez; e-posta ve belirteçler silinir." />
      <ErrorBox message={error} />
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[800px]">
          <thead>
            <tr className="border-b border-ink-100"><Th>Zaman</Th><Th>Platform</Th><Th>Sürüm</Th><Th>Sayfa</Th><Th>Hata</Th></tr>
          </thead>
          <tbody>
            {rows.length === 0 && <tr><Td className="text-ink-300">Kayıt yok.</Td></tr>}
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-ink-100 align-top">
                <Td className="whitespace-nowrap">{fmtDate(r.created_at, true)}</Td>
                <Td>{r.platform}</Td>
                <Td>{r.app_version}</Td>
                <Td className="text-xs">{r.path}</Td>
                <Td className="text-xs max-w-[420px]">
                  <span className="font-medium text-ink-800 break-words">{r.message}</span>
                  {r.stack && <pre className="mt-1 whitespace-pre-wrap text-ink-400 max-h-24 overflow-auto">{r.stack}</pre>}
                </Td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
