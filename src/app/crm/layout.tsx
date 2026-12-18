import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './crm.css';

export const metadata:Metadata={title:'CRM',robots:{index:false,follow:false}};
export const dynamic='force-dynamic';

export default function CrmLayout({children}:{children:ReactNode}) {
  return <div className="crm"><div className="wrap">{children}</div></div>;
}
