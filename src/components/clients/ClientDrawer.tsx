'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Card, CardContent } from '@/components/ui/Card';
import { Building2, Mail, Phone, MapPin, Briefcase, Users2, BarChart3, X } from 'lucide-react';

interface ClientDrawerProps {
  open: boolean;
  onClose: () => void;
  clientId: string | null;
}

export function ClientDrawer({ open, onClose, clientId }: ClientDrawerProps) {
  const [loading, setLoading] = useState(false);
  const [client, setClient] = useState<any | null>(null);

  useEffect(() => {
    const load = async () => {
      if (!open || !clientId) return;
      setLoading(true);
      try {
        const res = await fetch(`/api/clients/${clientId}`);
        if (res.ok) {
          const json = await res.json();
          setClient(json?.data || null);
        } else {
          setClient(null);
        }
      } catch (e) {
        setClient(null);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [open, clientId]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex">
      <div className="flex-1 bg-black/40" onClick={onClose} />
      <div className="w-full max-w-xl bg-white h-full shadow-xl border-l border-neutral-200 overflow-y-auto">
        <div className="flex items-center justify-between p-5 border-b border-neutral-200 bg-gradient-to-r from-neutral-50 to-neutral-100">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-primary-100 rounded-lg"><Building2 className="h-6 w-6 text-primary-600" /></div>
            <div>
              <h3 className="text-lg font-bold text-neutral-900">Client Details</h3>
              <p className="text-sm text-neutral-600">Quick overview and related activity</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-neutral-100 text-neutral-500 hover:text-neutral-700">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {loading ? (
            <div className="text-sm text-neutral-600">Loading...</div>
          ) : !client ? (
            <div className="text-sm text-neutral-600">No client found</div>
          ) : (
            <>
              {/* Header card */}
              <Card>
                <CardContent className="p-5">
                  <div className="flex items-start justify-between">
                    <div>
                      <h4 className="text-xl font-semibold text-neutral-900">{client.name}</h4>
                      <div className="mt-2 flex flex-wrap gap-2 text-sm text-neutral-700">
                        {client.industry && <span className="px-2 py-1 bg-neutral-100 rounded-md border border-neutral-200">{client.industry}</span>}
                        {client.contactPerson && <span className="px-2 py-1 bg-neutral-100 rounded-md border border-neutral-200">{client.contactPerson}</span>}
                        {client.email && (
                          <span className="inline-flex items-center px-2 py-1 bg-neutral-100 rounded-md border border-neutral-200">
                            <Mail className="h-3 w-3 mr-1" /> {client.email}
                          </span>
                        )}
                        {client.phone && (
                          <span className="inline-flex items-center px-2 py-1 bg-neutral-100 rounded-md border border-neutral-200">
                            <Phone className="h-3 w-3 mr-1" /> {client.phone}
                          </span>
                        )}
                        {client.address && (
                          <span className="inline-flex items-center px-2 py-1 bg-neutral-100 rounded-md border border-neutral-200">
                            <MapPin className="h-3 w-3 mr-1" /> {client.address}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* KPIs */}
              <div className="grid grid-cols-3 gap-3">
                <div className="bg-white rounded-xl border border-neutral-200 p-4">
                  <div className="text-xs text-neutral-600 mb-1 inline-flex items-center"><Briefcase className="h-3 w-3 mr-1"/>Open Jobs</div>
                  <div className="text-xl font-semibold">{client._count?.jobs || 0}</div>
                </div>
                <div className="bg-white rounded-xl border border-neutral-200 p-4">
                  <div className="text-xs text-neutral-600 mb-1 inline-flex items-center"><Users2 className="h-3 w-3 mr-1"/>Projects</div>
                  <div className="text-xl font-semibold">{client._count?.projects || 0}</div>
                </div>
                <div className="bg-white rounded-xl border border-neutral-200 p-4">
                  <div className="text-xs text-neutral-600 mb-1 inline-flex items-center"><BarChart3 className="h-3 w-3 mr-1"/>Activities</div>
                  <div className="text-xl font-semibold">{client._count?.activities || 0}</div>
                </div>
              </div>

              {/* Related */}
              <Card>
                <CardContent className="p-5">
                  <h5 className="text-sm font-semibold text-neutral-900 mb-3">Recent Jobs</h5>
                  <div className="space-y-2 text-sm">
                    {(client.jobs || []).slice(0, 5).map((j: any) => (
                      <div key={j.id} className="flex items-center justify-between p-2 border rounded-lg">
                        <div>
                          <div className="font-medium">{j.title}</div>
                          <div className="text-neutral-600 text-xs">{new Date(j.createdAt).toLocaleDateString()} • {j.status}</div>
                        </div>
                        <Button variant="outline" size="sm">Open</Button>
                      </div>
                    ))}
                    {(!client.jobs || client.jobs.length === 0) && (
                      <div className="text-neutral-600">No jobs yet</div>
                    )}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-5">
                  <h5 className="text-sm font-semibold text-neutral-900 mb-3">Projects</h5>
                  <div className="space-y-2 text-sm">
                    {(client.projects || []).slice(0, 5).map((p: any) => (
                      <div key={p.id} className="flex items-center justify-between p-2 border rounded-lg">
                        <div>
                          <div className="font-medium">{p.name}</div>
                          <div className="text-neutral-600 text-xs">{p.status}</div>
                        </div>
                        <Button variant="outline" size="sm">Open</Button>
                      </div>
                    ))}
                    {(!client.projects || client.projects.length === 0) && (
                      <div className="text-neutral-600">No projects yet</div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </>
          )}
        </div>
      </div>
    </div>
  );
}


