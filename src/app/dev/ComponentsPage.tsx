import { useState } from 'react'
import { Inbox } from 'lucide-react'
import {
  Alert, Badge, Button, Card, ConfidenceBar, EmptyState, Input, Modal, ProgressBar, Spinner, Table, Tabs,
} from '@/components/ui'

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">{title}</h2>
      {children}
    </section>
  )
}

export default function ComponentsPage() {
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState('a')
  const rows = [
    { club: 'Driver', carry: 245 },
    { club: '7 Iron', carry: 158 },
  ]
  return (
    <div className="mx-auto max-w-4xl space-y-10 p-6">
      <h1 className="text-2xl font-bold">Components</h1>
      <Section title="Button">
        <div className="flex flex-wrap items-center gap-3">
          <Button>Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Danger</Button>
          <Button loading>Loading</Button>
          <Button disabled>Disabled</Button>
          <Button size="sm">Small</Button>
          <Button size="lg">Large</Button>
        </div>
      </Section>
      <Section title="Input">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Email" placeholder="you@example.com" hint="We never share it" />
          <Input label="Password" type="password" error="Required" />
          <Input label="Disabled" disabled />
        </div>
      </Section>
      <Section title="Card">
        <div className="grid gap-4 sm:grid-cols-2">
          <Card>Default card</Card>
          <Card hover padding="lg">Hover card</Card>
        </div>
      </Section>
      <Section title="Badge">
        <div className="flex flex-wrap gap-2">
          {(['green', 'blue', 'amber', 'red', 'purple', 'gray'] as const).map((v) => (
            <Badge key={v} variant={v}>{v}</Badge>
          ))}
          <Badge size="md">medium</Badge>
        </div>
      </Section>
      <Section title="Spinner">
        <div className="flex items-center gap-4">
          <Spinner size="sm" /><Spinner /><Spinner size="lg" />
        </div>
      </Section>
      <Section title="Tabs">
        <Tabs
          tabs={[{ id: 'a', label: 'Overview' }, { id: 'b', label: 'Shots', count: 12 }, { id: 'c', label: 'Notes' }]}
          active={tab}
          onChange={setTab}
        />
      </Section>
      <Section title="ProgressBar / ConfidenceBar">
        <div className="space-y-3">
          <ProgressBar value={60} />
          <ProgressBar value={30} color="amber" size="sm" />
          <ConfidenceBar value={88} />
          <ConfidenceBar value={62} />
          <ConfidenceBar value={31} />
        </div>
      </Section>
      <Section title="Table">
        <Table
          columns={[{ key: 'club', label: 'Club' }, { key: 'carry', label: 'Carry', render: (r) => `${r.carry} yd` }]}
          data={rows}
        />
        <Table columns={[{ key: 'x', label: 'Empty' }]} data={[]} emptyMessage="Nothing here yet" />
      </Section>
      <Section title="Alert">
        <div className="space-y-3">
          <Alert variant="info" title="Info">Round saved as draft.</Alert>
          <Alert variant="success" title="Success">Clip uploaded.</Alert>
          <Alert variant="warning" title="Warning">Low confidence on 3 shots.</Alert>
          <Alert variant="error" title="Error" onDismiss={() => {}}>Upload failed.</Alert>
        </div>
      </Section>
      <Section title="EmptyState">
        <Card>
          <EmptyState
            icon={<Inbox />}
            title="No rounds yet"
            description="Create your first round to start tracking shots."
            action={{ label: 'New round', onClick: () => {} }}
          />
        </Card>
      </Section>
      <Section title="Modal">
        <Button onClick={() => setOpen(true)}>Open modal</Button>
        <Modal open={open} onClose={() => setOpen(false)} title="Example modal">
          <p className="mb-4 text-sm">ESC, outside click, or the close button dismisses this.</p>
          <Input label="Focus trapped" />
          <div className="mt-4 flex justify-end"><Button onClick={() => setOpen(false)}>Done</Button></div>
        </Modal>
      </Section>
    </div>
  )
}
