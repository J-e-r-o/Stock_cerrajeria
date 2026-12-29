import {
  Box, Button, Chip, DialogActions, DialogContent, DialogTitle,
  MenuItem, Paper, Stack, Tab, Tabs, Table, TableBody, TableCell,
  TableHead, TableRow, TextField, Typography,
} from '@mui/material'
import { useMutation, useQuery, useQueryClient, type UseMutationResult } from '@tanstack/react-query'
import { useState, type FormEvent, type ReactNode } from 'react'
import { api } from '../api'
import Buscador from '../Buscador'
import CampoNumero from '../CampoNumero'
import CampoTelefonos, { Telefonos } from '../CampoTelefonos'
import FormDialog from '../FormDialog'
import LoadError from '../LoadError'
import PageHeader from '../PageHeader'
import RowActions from '../RowActions'
import TableSkeleton from '../TableSkeleton'
import { toast } from '../toast'
import ConfirmDialog from '../ConfirmDialog'
import { usePedido, type Item } from '../useAgregar'

type Almacen = { id:number; codigo:string; nombre:string; descripcion?:string; estado:string }
type Proveedor = { id:number; nombre:string; contacto?:string; telefonos:string[]; email?:string; plazoEntregaDias:number; estado:string }
type Categoria = { id:number; codigo:string; nombre:string; categoriaPadreId?:number; descripcion?:string }
type Cliente = { id:number; nombre:string; email?:string; telefonos:string[]; estado:string }

const tabs = ['Almacenes', 'Proveedores', 'Categorías', 'Clientes']
const items: Item[] = ['almacen', 'proveedor', 'categoria', 'cliente']

/** Dialog of a new one. When another form asked for it, it starts open and closing it goes back there. */
function useDialogo() {
  const { pedido, regresar } = usePedido()
  const [open, setOpen] = useState(!!pedido)
  return {
    open,
    abrir: () => setOpen(true),
    cerrar: (id?: number) => { if (pedido) regresar(id); else setOpen(false) },
    nombre: pedido?.nombre ?? '',
  }
}

export default function Catalogos() {
  const { pedido } = usePedido()
  const [tab, setTab] = useState(pedido ? items.indexOf(pedido.item) : 0)
  return (
    <>
      <PageHeader />
      <Tabs variant="scrollable" allowScrollButtonsMobile value={tab} onChange={(_, value) => setTab(value)} sx={{ mb: 3 }}>
        {tabs.map((label) => <Tab key={label} label={label} />)}
      </Tabs>
      {tab === 0 && <AlmacenesCrud />}
      {tab === 1 && <ProveedoresCrud />}
      {tab === 2 && <CategoriasCrud />}
      {tab === 3 && <ClientesCrud />}
    </>
  )
}

function AlmacenesCrud() {
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState<Almacen | null>(null)
  const { open, abrir, cerrar, nombre } = useDialogo()
  const query = useQuery({ queryKey: ['almacenes'], queryFn: () => api<Almacen[]>('/api/v1/almacenes') })
  const save = useMutation({
    mutationFn: (body: Record<string, unknown> & { id?: number }) => {
      const { id, ...payload } = body
      return api<Almacen>(id ? `/api/v1/almacenes/${id}` : '/api/v1/almacenes', {
        method: id ? 'PUT' : 'POST', body: JSON.stringify(payload),
      })
    },
    onSuccess: ({ id }) => { queryClient.invalidateQueries({ queryKey: ['almacenes'] }); cerrar(id); toast('Almacén guardado') },
  })
  const remove = useMutation({
    mutationFn: (id:number) => api<void>(`/api/v1/almacenes/${id}`, { method:'DELETE' }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['almacenes'] }); toast('Almacén eliminado') },
  })
  function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form=new FormData(event.currentTarget)
    save.mutate({ ...(editing ? {id:editing.id}:{}), codigo:String(form.get('codigo')), nombre:String(form.get('nombre')),
      descripcion:String(form.get('descripcion')||''), estado:String(form.get('estado')) })
  }
  return (
    <CrudShell title="Almacenes" create="Nuevo almacén" onCreate={() => { setEditing(null); abrir() }}>
      <TableRows item="almacén" plural="almacenes" query={query} rows={query.data ?? []} columns={[
        ['Código',(r:Almacen)=>r.codigo],['Nombre',(r:Almacen)=>r.nombre],['Estado',(r:Almacen)=><EstadoChip estado={r.estado} />],
      ]} onEdit={(r) => {setEditing(r);abrir()}} remove={remove} />
      <FormDialog open={open} onClose={() => cerrar()} fullWidth>
        <Box component="form" onSubmit={submit}>
          <DialogTitle>{editing ? 'Editar' : 'Nuevo'} almacén</DialogTitle>
          <DialogContent><Stack spacing={2} sx={{mt:1}}>
            <TextField name="codigo" label="Código" required defaultValue={editing?.codigo ?? ''}/>
            <TextField name="nombre" label="Nombre" required defaultValue={editing?.nombre ?? nombre}/>
            <TextField name="descripcion" label="Descripción" defaultValue={editing?.descripcion ?? ''}/>
            <TextField name="estado" label="Estado" select required defaultValue={editing?.estado ?? 'activo'}>
              <MenuItem value="activo">Activo</MenuItem><MenuItem value="inactivo">Inactivo</MenuItem>
            </TextField>
          </Stack></DialogContent>
          <DialogActions><Button onClick={() => cerrar()}>Cancelar</Button><Button type="submit" variant="contained" loading={save.isPending}>Guardar</Button></DialogActions>
        </Box>
      </FormDialog>
    </CrudShell>
  )
}

function ProveedoresCrud() {
  const queryClient=useQueryClient(); const [editing,setEditing]=useState<Proveedor|null>(null); const {open,abrir,cerrar,nombre}=useDialogo()
  const query=useQuery({queryKey:['proveedores'],queryFn:()=>api<Proveedor[]>('/api/v1/proveedores')})
  const save=useMutation({
    mutationFn:(body:Record<string,unknown>&{id?:number})=>{const {id,...payload}=body;return api<Proveedor>(id?`/api/v1/proveedores/${id}`:'/api/v1/proveedores',{method:id?'PUT':'POST',body:JSON.stringify(payload)})},
    onSuccess:({id})=>{queryClient.invalidateQueries({queryKey:['proveedores']});cerrar(id); toast('Proveedor guardado')}
  })
  const remove=useMutation({mutationFn:(id:number)=>api<void>(`/api/v1/proveedores/${id}`,{method:'DELETE'}),onSuccess: () => { queryClient.invalidateQueries({queryKey:['proveedores']}); toast('Proveedor eliminado') }})
  function submit(event:FormEvent<HTMLFormElement>) {event.preventDefault();const form=new FormData(event.currentTarget);save.mutate({
    ...(editing?{id:editing.id}:{}),nombre:String(form.get('nombre')),contacto:String(form.get('contacto')||''),telefonos:form.getAll('telefonos').filter(Boolean),email:String(form.get('email')||''),plazoEntregaDias:Number(form.get('plazoEntregaDias')),estado:String(form.get('estado'))
  })}
  return <CrudShell title="Proveedores" create="Nuevo proveedor" onCreate={()=>{setEditing(null);abrir()}}>
    <TableRows item="proveedor" plural="proveedores" query={query} rows={query.data??[]} columns={[['Nombre',(r:Proveedor)=>r.nombre],['Teléfonos',(r:Proveedor)=><Telefonos numeros={r.telefonos} />],['Email',(r:Proveedor)=>r.email??'-'],['Plazo (días)',(r:Proveedor)=>String(r.plazoEntregaDias)],['Estado',(r:Proveedor)=><EstadoChip estado={r.estado} />]]} onEdit={(r)=>{setEditing(r);abrir()}} remove={remove} />
    <FormDialog open={open} onClose={()=>cerrar()} fullWidth><Box component="form" onSubmit={submit}>
      <DialogTitle>{editing?'Editar':'Nuevo'} proveedor</DialogTitle><DialogContent><Stack spacing={2} sx={{mt:1}}>
        <TextField name="nombre" label="Nombre" required defaultValue={editing?.nombre??nombre}/>
        <TextField name="contacto" label="Persona de contacto" defaultValue={editing?.contacto??''}/>
        <CampoTelefonos defaultValue={editing?.telefonos}/>
        <TextField name="email" label="Email" type="email" defaultValue={editing?.email??''}/>
        <CampoNumero name="plazoEntregaDias" label="Plazo de entrega (días)" decimales={0} min={1} required defaultValue={editing?.plazoEntregaDias??1}/>
        <TextField name="estado" label="Estado" select required defaultValue={editing?.estado??'activo'}><MenuItem value="activo">Activo</MenuItem><MenuItem value="inactivo">Inactivo</MenuItem></TextField>
      </Stack></DialogContent><DialogActions><Button onClick={()=>cerrar()}>Cancelar</Button><Button type="submit" variant="contained" loading={save.isPending}>Guardar</Button></DialogActions>
    </Box></FormDialog>
  </CrudShell>
}

function CategoriasCrud() {
  const qc=useQueryClient(); const [editing,setEditing]=useState<Categoria|null>(null); const {open,abrir,cerrar,nombre}=useDialogo()
  const query=useQuery({queryKey:['categorias'],queryFn:()=>api<Categoria[]>('/api/v1/categorias')})
  const save=useMutation({mutationFn:(body:Record<string,unknown>&{id?:number})=>{const {id,...payload}=body;return api<Categoria>(id?`/api/v1/categorias/${id}`:'/api/v1/categorias',{method:id?'PUT':'POST',body:JSON.stringify(payload)})},onSuccess:({id})=>{qc.invalidateQueries({queryKey:['categorias']});cerrar(id); toast('Categoría guardada')}})
  const remove=useMutation({mutationFn:(id:number)=>api<void>(`/api/v1/categorias/${id}`,{method:'DELETE'}),onSuccess: () => { qc.invalidateQueries({queryKey:['categorias']}); toast('Categoría eliminada') }})
  function submit(event:FormEvent<HTMLFormElement>) {event.preventDefault();const form=new FormData(event.currentTarget);save.mutate({
    ...(editing?{id:editing.id}:{}),codigo:String(form.get('codigo')),nombre:String(form.get('nombre')),categoriaPadreId:form.get('categoriaPadreId')?Number(form.get('categoriaPadreId')):null,descripcion:String(form.get('descripcion')||'')
  })}
  return <CrudShell title="Categorías" create="Nueva categoría" onCreate={()=>{setEditing(null);abrir()}}>
    <TableRows item="categoría" plural="categorías" query={query} rows={query.data??[]} columns={[['Código',(r:Categoria)=>r.codigo],['Nombre',(r:Categoria)=>r.nombre]]} onEdit={(r)=>{setEditing(r);abrir()}} remove={remove} />
    <FormDialog open={open} onClose={()=>cerrar()} fullWidth><Box component="form" onSubmit={submit}>
      <DialogTitle>{editing?'Editar':'Nueva'} categoría</DialogTitle><DialogContent><Stack spacing={2} sx={{mt:1}}>
        <TextField name="codigo" label="Código" required defaultValue={editing?.codigo??''}/><TextField name="nombre" label="Nombre" required defaultValue={editing?.nombre??nombre}/>
        <Buscador name="categoriaPadreId" label="Categoría padre (opcional)" options={query.data?.filter((c)=>c.id!==editing?.id)} defaultValue={editing?.categoriaPadreId?[editing.categoriaPadreId]:[]}/>
        <TextField name="descripcion" label="Descripción" defaultValue={editing?.descripcion??''}/>
      </Stack></DialogContent><DialogActions><Button onClick={()=>cerrar()}>Cancelar</Button><Button type="submit" variant="contained" loading={save.isPending}>Guardar</Button></DialogActions>
    </Box></FormDialog>
  </CrudShell>
}

function ClientesCrud() {
  const qc=useQueryClient(); const [editing,setEditing]=useState<Cliente|null>(null); const {open,abrir,cerrar,nombre}=useDialogo()
  const query=useQuery({queryKey:['clientes'],queryFn:()=>api<Cliente[]>('/api/v1/clientes')})
  const save=useMutation({mutationFn:(body:Record<string,unknown>&{id?:number})=>{const {id,...payload}=body;return api<Cliente>(id?`/api/v1/clientes/${id}`:'/api/v1/clientes',{method:id?'PUT':'POST',body:JSON.stringify(payload)})},onSuccess:({id})=>{qc.invalidateQueries({queryKey:['clientes']});cerrar(id); toast('Cliente guardado')}})
  const remove=useMutation({mutationFn:(id:number)=>api<void>(`/api/v1/clientes/${id}`,{method:'DELETE'}),onSuccess: () => { qc.invalidateQueries({queryKey:['clientes']}); toast('Cliente eliminado') }})
  function submit(event:FormEvent<HTMLFormElement>) {event.preventDefault();const form=new FormData(event.currentTarget);save.mutate({... (editing?{id:editing.id}:{}),nombre:String(form.get('nombre')),telefonos:form.getAll('telefonos').filter(Boolean),email:String(form.get('email')||''),estado:String(form.get('estado'))})}
  return <CrudShell title="Clientes" create="Nuevo cliente" onCreate={()=>{setEditing(null);abrir()}}>
    <TableRows item="cliente" plural="clientes" query={query} rows={query.data??[]} columns={[['Nombre',(r:Cliente)=>r.nombre],['Teléfonos',(r:Cliente)=><Telefonos numeros={r.telefonos} />],['Email',(r:Cliente)=>r.email??'-'],['Estado',(r:Cliente)=><EstadoChip estado={r.estado} />]]} onEdit={(r)=>{setEditing(r);abrir()}} remove={remove} />
    <FormDialog open={open} onClose={()=>cerrar()} fullWidth><Box component="form" onSubmit={submit}>
      <DialogTitle>{editing?'Editar':'Nuevo'} cliente</DialogTitle><DialogContent><Stack spacing={2} sx={{mt:1}}>
        <TextField name="nombre" label="Nombre" required defaultValue={editing?.nombre??nombre}/>
        <CampoTelefonos defaultValue={editing?.telefonos}/>
        <TextField name="email" label="Email" type="email" defaultValue={editing?.email??''}/>
        <TextField name="estado" label="Estado" select required defaultValue={editing?.estado??'activo'}><MenuItem value="activo">Activo</MenuItem><MenuItem value="inactivo">Inactivo</MenuItem></TextField>
      </Stack></DialogContent><DialogActions><Button onClick={()=>cerrar()}>Cancelar</Button><Button type="submit" variant="contained" loading={save.isPending}>Guardar</Button></DialogActions>
    </Box></FormDialog>
  </CrudShell>
}

function CrudShell({ title, create, onCreate, children }: { title: string; create: string; onCreate: () => void; children: ReactNode }) {
  return (
    <>
      <Stack direction="row" sx={{ gap: 2, flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Typography variant="h6" component="h2">{title}</Typography>
        <Button variant="contained" onClick={onCreate}>{create}</Button>
      </Stack>
      {children}
    </>
  )
}

function EstadoChip({ estado }: { estado: string }) {
  const activo = estado === 'activo'
  return <Chip size="small" variant="outlined" color={activo ? 'success' : 'default'} label={activo ? 'Activo' : estado === 'inactivo' ? 'Inactivo' : estado} />
}

function TableRows<T extends { id: number; nombre: string }>({ item, plural, query, rows, columns, onEdit, remove }: {
  item: string; plural: string; query: { isLoading: boolean; isError: boolean; refetch: () => unknown }; rows: T[]; columns: [string, (row: T) => ReactNode][]
  onEdit: (row: T) => void; remove: UseMutationResult<void, Error, number>
}) {
  const [deleting, setDeleting] = useState<T | null>(null)
  if (query.isError) return <LoadError queries={[query]}>No se pudo cargar.</LoadError>
  return (
    <>
      <Paper variant="outlined" sx={{ overflowX: 'auto' }}>
        <Table>
          <TableHead><TableRow>
            {columns.map(([label]) => <TableCell key={label}>{label}</TableCell>)}
            <TableCell align="right">Acciones</TableCell>
          </TableRow></TableHead>
          <TableBody>
            {query.isLoading ? <TableSkeleton columns={columns.length + 1} height={44} /> : rows.map((row) => (
              <TableRow key={row.id}>
                {columns.map(([label, render]) => <TableCell key={label} data-label={label}>{render(row)}</TableCell>)}
                <TableCell data-label="" align="right">
                  <RowActions item={item} name={row.nombre} onEdit={() => onEdit(row)} onDelete={() => setDeleting(row)} />
                </TableCell>
              </TableRow>
            ))}
            {!query.isLoading && !rows.length && (
              <TableRow><TableCell colSpan={columns.length + 1} align="center">Todavía no hay {plural}. Use el botón de arriba para empezar.</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </Paper>
      <ConfirmDialog
        open={!!deleting}
        title={`Eliminar ${item}`}
        loading={remove.isPending}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && remove.mutate(deleting.id, { onSuccess: () => setDeleting(null) })}
      >
        ¿Eliminar {deleting?.nombre}?
      </ConfirmDialog>
    </>
  )
}
