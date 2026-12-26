import {
  Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle,
  IconButton, MenuItem, Paper, Stack, Tab, Tabs, Table, TableBody, TableCell,
  TableHead, TableRow, TextField, Typography,
} from '@mui/material'
import DeleteOutlined from '@mui/icons-material/DeleteOutlined'
import EditOutlined from '@mui/icons-material/EditOutlined'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent, type ReactNode } from 'react'
import { api } from '../api'

type Almacen = { id:number; codigo:string; nombre:string; descripcion?:string; estado:string }
type Proveedor = { id:number; nombre:string; contacto?:string; email?:string; plazoEntregaDias:number; estado:string }
type Categoria = { id:number; codigo:string; nombre:string; categoriaPadreId?:number; descripcion?:string; color?:string }
type Cliente = { id:number; nombre:string; email?:string; estado:string }

const tabs = ['Almacenes', 'Proveedores', 'Categorías', 'Clientes']

export default function Catalogos() {
  const [tab, setTab] = useState(0)
  return (
    <>
      <Typography variant="h4" component="h1" sx={{ mb: 2 }}>Catálogos</Typography>
      <Tabs value={tab} onChange={(_, value) => setTab(value)} sx={{ mb: 3 }}>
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
  const [open, setOpen] = useState(false)
  const query = useQuery({ queryKey: ['almacenes'], queryFn: () => api<Almacen[]>('/api/v1/almacenes') })
  const save = useMutation({
    mutationFn: (body: Record<string, unknown> & { id?: number }) => {
      const { id, ...payload } = body
      return api<Almacen>(id ? `/api/v1/almacenes/${id}` : '/api/v1/almacenes', {
        method: id ? 'PUT' : 'POST', body: JSON.stringify(payload),
      })
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['almacenes'] }); setOpen(false) },
  })
  const remove = useMutation({
    mutationFn: (id:number) => api<void>(`/api/v1/almacenes/${id}`, { method:'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['almacenes'] }),
  })
  function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form=new FormData(event.currentTarget)
    save.mutate({ ...(editing ? {id:editing.id}:{}), codigo:String(form.get('codigo')), nombre:String(form.get('nombre')),
      descripcion:String(form.get('descripcion')||''), estado:String(form.get('estado')) })
  }
  return (
    <CrudShell title="Almacenes" onCreate={() => { setEditing(null); setOpen(true) }}>
      <TableRows query={query} rows={query.data ?? []} columns={[
        ['Código',(r:Almacen)=>r.codigo],['Nombre',(r:Almacen)=>r.nombre],['Estado',(r:Almacen)=>r.estado],
      ]} onEdit={(r) => {setEditing(r);setOpen(true)}} onDelete={(r) => remove.mutate(r.id)} />
      <Dialog open={open} onClose={() => setOpen(false)} fullWidth>
        <Box component="form" onSubmit={submit}>
          <DialogTitle>{editing ? 'Editar' : 'Nuevo'} almacén</DialogTitle>
          <DialogContent><Stack spacing={2} sx={{mt:1}}>
            {save.isError && <Alert severity="error">{save.error.message}</Alert>}
            <TextField name="codigo" label="Código" required defaultValue={editing?.codigo ?? ''}/>
            <TextField name="nombre" label="Nombre" required defaultValue={editing?.nombre ?? ''}/>
            <TextField name="descripcion" label="Descripción" defaultValue={editing?.descripcion ?? ''}/>
            <TextField name="estado" label="Estado" select required defaultValue={editing?.estado ?? 'activo'}>
              <MenuItem value="activo">Activo</MenuItem><MenuItem value="inactivo">Inactivo</MenuItem>
            </TextField>
          </Stack></DialogContent>
          <DialogActions><Button onClick={() => setOpen(false)}>Cancelar</Button><Button type="submit" variant="contained">Guardar</Button></DialogActions>
        </Box>
      </Dialog>
    </CrudShell>
  )
}

function ProveedoresCrud() {
  const queryClient=useQueryClient(); const [editing,setEditing]=useState<Proveedor|null>(null); const [open,setOpen]=useState(false)
  const query=useQuery({queryKey:['proveedores'],queryFn:()=>api<Proveedor[]>('/api/v1/proveedores')})
  const save=useMutation({
    mutationFn:(body:Record<string,unknown>&{id?:number})=>{const {id,...payload}=body;return api<Proveedor>(id?`/api/v1/proveedores/${id}`:'/api/v1/proveedores',{method:id?'PUT':'POST',body:JSON.stringify(payload)})},
    onSuccess:()=>{queryClient.invalidateQueries({queryKey:['proveedores']});setOpen(false)}
  })
  const remove=useMutation({mutationFn:(id:number)=>api<void>(`/api/v1/proveedores/${id}`,{method:'DELETE'}),onSuccess:()=>queryClient.invalidateQueries({queryKey:['proveedores']})})
  function submit(event:FormEvent<HTMLFormElement>) {event.preventDefault();const form=new FormData(event.currentTarget);save.mutate({
    ...(editing?{id:editing.id}:{}),nombre:String(form.get('nombre')),contacto:String(form.get('contacto')||''),email:String(form.get('email')||''),plazoEntregaDias:Number(form.get('plazoEntregaDias')),estado:String(form.get('estado'))
  })}
  return <CrudShell title="Proveedores" onCreate={()=>{setEditing(null);setOpen(true)}}>
    <TableRows query={query} rows={query.data??[]} columns={[['Nombre',(r:Proveedor)=>r.nombre],['Email',(r:Proveedor)=>r.email??'-'],['Plazo (días)',(r:Proveedor)=>String(r.plazoEntregaDias)],['Estado',(r:Proveedor)=>r.estado]]} onEdit={(r)=>{setEditing(r);setOpen(true)}} onDelete={(r)=>remove.mutate(r.id)}/>
    <Dialog open={open} onClose={()=>setOpen(false)} fullWidth><Box component="form" onSubmit={submit}>
      <DialogTitle>{editing?'Editar':'Nuevo'} proveedor</DialogTitle><DialogContent><Stack spacing={2} sx={{mt:1}}>
        {save.isError&&<Alert severity="error">{save.error.message}</Alert>}
        <TextField name="nombre" label="Nombre" required defaultValue={editing?.nombre??''}/>
        <TextField name="contacto" label="Contacto" defaultValue={editing?.contacto??''}/>
        <TextField name="email" label="Email" type="email" defaultValue={editing?.email??''}/>
        <TextField name="plazoEntregaDias" label="Plazo de entrega (días)" type="number" required slotProps={{htmlInput:{min:1,step:1}}} defaultValue={editing?.plazoEntregaDias??1}/>
        <TextField name="estado" label="Estado" select required defaultValue={editing?.estado??'activo'}><MenuItem value="activo">Activo</MenuItem><MenuItem value="inactivo">Inactivo</MenuItem></TextField>
      </Stack></DialogContent><DialogActions><Button onClick={()=>setOpen(false)}>Cancelar</Button><Button type="submit" variant="contained">Guardar</Button></DialogActions>
    </Box></Dialog>
  </CrudShell>
}

function CategoriasCrud() {
  const qc=useQueryClient(); const [editing,setEditing]=useState<Categoria|null>(null); const [open,setOpen]=useState(false)
  const query=useQuery({queryKey:['categorias'],queryFn:()=>api<Categoria[]>('/api/v1/categorias')})
  const save=useMutation({mutationFn:(body:Record<string,unknown>&{id?:number})=>{const {id,...payload}=body;return api<Categoria>(id?`/api/v1/categorias/${id}`:'/api/v1/categorias',{method:id?'PUT':'POST',body:JSON.stringify(payload)})},onSuccess:()=>{qc.invalidateQueries({queryKey:['categorias']});setOpen(false)}})
  const remove=useMutation({mutationFn:(id:number)=>api<void>(`/api/v1/categorias/${id}`,{method:'DELETE'}),onSuccess:()=>qc.invalidateQueries({queryKey:['categorias']})})
  function submit(event:FormEvent<HTMLFormElement>) {event.preventDefault();const form=new FormData(event.currentTarget);save.mutate({
    ...(editing?{id:editing.id}:{}),codigo:String(form.get('codigo')),nombre:String(form.get('nombre')),categoriaPadreId:form.get('categoriaPadreId')?Number(form.get('categoriaPadreId')):null,descripcion:String(form.get('descripcion')||''),color:String(form.get('color')||'')||null
  })}
  return <CrudShell title="Categorías" onCreate={()=>{setEditing(null);setOpen(true)}}>
    <TableRows query={query} rows={query.data??[]} columns={[['Código',(r:Categoria)=>r.codigo],['Nombre',(r:Categoria)=>r.nombre],['Color',(r:Categoria)=>r.color??'-']]} onEdit={(r)=>{setEditing(r);setOpen(true)}} onDelete={(r)=>remove.mutate(r.id)}/>
    <Dialog open={open} onClose={()=>setOpen(false)} fullWidth><Box component="form" onSubmit={submit}>
      <DialogTitle>{editing?'Editar':'Nueva'} categoría</DialogTitle><DialogContent><Stack spacing={2} sx={{mt:1}}>
        {save.isError&&<Alert severity="error">{save.error.message}</Alert>}
        <TextField name="codigo" label="Código" required defaultValue={editing?.codigo??''}/><TextField name="nombre" label="Nombre" required defaultValue={editing?.nombre??''}/>
        <TextField name="categoriaPadreId" label="Categoría padre" select defaultValue={editing?.categoriaPadreId??''}><MenuItem value="">Ninguna</MenuItem>{query.data?.filter((c)=>c.id!==editing?.id).map((c)=><MenuItem key={c.id} value={c.id}>{c.nombre}</MenuItem>)}</TextField>
        <TextField name="descripcion" label="Descripción" defaultValue={editing?.descripcion??''}/><TextField name="color" label="Color (#RRGGBB)" defaultValue={editing?.color??''}/>
      </Stack></DialogContent><DialogActions><Button onClick={()=>setOpen(false)}>Cancelar</Button><Button type="submit" variant="contained">Guardar</Button></DialogActions>
    </Box></Dialog>
  </CrudShell>
}

function ClientesCrud() {
  const qc=useQueryClient(); const [editing,setEditing]=useState<Cliente|null>(null); const [open,setOpen]=useState(false)
  const query=useQuery({queryKey:['clientes'],queryFn:()=>api<Cliente[]>('/api/v1/clientes')})
  const save=useMutation({mutationFn:(body:Record<string,unknown>&{id?:number})=>{const {id,...payload}=body;return api<Cliente>(id?`/api/v1/clientes/${id}`:'/api/v1/clientes',{method:id?'PUT':'POST',body:JSON.stringify(payload)})},onSuccess:()=>{qc.invalidateQueries({queryKey:['clientes']});setOpen(false)}})
  const remove=useMutation({mutationFn:(id:number)=>api<void>(`/api/v1/clientes/${id}`,{method:'DELETE'}),onSuccess:()=>qc.invalidateQueries({queryKey:['clientes']})})
  function submit(event:FormEvent<HTMLFormElement>) {event.preventDefault();const form=new FormData(event.currentTarget);save.mutate({... (editing?{id:editing.id}:{}),nombre:String(form.get('nombre')),email:String(form.get('email')||''),estado:String(form.get('estado'))})}
  return <CrudShell title="Clientes" onCreate={()=>{setEditing(null);setOpen(true)}}>
    <TableRows query={query} rows={query.data??[]} columns={[['Nombre',(r:Cliente)=>r.nombre],['Email',(r:Cliente)=>r.email??'-'],['Estado',(r:Cliente)=>r.estado]]} onEdit={(r)=>{setEditing(r);setOpen(true)}} onDelete={(r)=>remove.mutate(r.id)}/>
    <Dialog open={open} onClose={()=>setOpen(false)} fullWidth><Box component="form" onSubmit={submit}>
      <DialogTitle>{editing?'Editar':'Nuevo'} cliente</DialogTitle><DialogContent><Stack spacing={2} sx={{mt:1}}>
        {save.isError&&<Alert severity="error">{save.error.message}</Alert>}
        <TextField name="nombre" label="Nombre" required defaultValue={editing?.nombre??''}/><TextField name="email" label="Email" type="email" defaultValue={editing?.email??''}/>
        <TextField name="estado" label="Estado" select required defaultValue={editing?.estado??'activo'}><MenuItem value="activo">Activo</MenuItem><MenuItem value="inactivo">Inactivo</MenuItem></TextField>
      </Stack></DialogContent><DialogActions><Button onClick={()=>setOpen(false)}>Cancelar</Button><Button type="submit" variant="contained">Guardar</Button></DialogActions>
    </Box></Dialog>
  </CrudShell>
}

function CrudShell({title,onCreate,children}:{title:string;onCreate:()=>void;children:ReactNode}) {
  return <><Stack direction="row" sx={{justifyContent:'space-between',alignItems:'center',mb:2}}><Typography variant="h6">{title}</Typography><Button variant="contained" onClick={onCreate}>Nuevo</Button></Stack>{children}</>
}

function TableRows<T extends {id:number}>({query,rows,columns,onEdit,onDelete}:{query:{isLoading:boolean;isError:boolean};rows:T[];columns:[string,(row:T)=>string][];onEdit:(row:T)=>void;onDelete:(row:T)=>void}) {
  if (query.isLoading) return <Paper sx={{p:3}}>Cargando...</Paper>
  if (query.isError) return <Alert severity="error">No se pudo cargar.</Alert>
  return <Paper variant="outlined" sx={{overflowX:'auto'}}><Table><TableHead><TableRow>{columns.map(([label])=><TableCell key={label}>{label}</TableCell>)}<TableCell align="right">Acciones</TableCell></TableRow></TableHead>
    <TableBody>{rows.map((row)=><TableRow key={row.id}>{columns.map(([label,render])=><TableCell key={label}>{render(row)}</TableCell>)}
      <TableCell align="right"><IconButton onClick={()=>onEdit(row)}><EditOutlined/></IconButton><IconButton onClick={()=>{if(window.confirm('¿Eliminar registro?'))onDelete(row)}}><DeleteOutlined/></IconButton></TableCell>
    </TableRow>)}</TableBody></Table></Paper>
}
