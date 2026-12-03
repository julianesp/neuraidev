import { NextResponse, after } from 'next/server';
import { getSupabaseClient } from '@/lib/db';
import { auth } from '@clerk/nextjs/server';
import { getCurrentUserWithRole } from '@/lib/auth/server-roles';
import { authenticateRequest } from '@/lib/auth/api-auth';
import { avisarPublicacion } from '@/lib/avisosPublicacion';

// Cliente D1 compatible con API Supabase
function createAdminClient() {
  return getSupabaseClient();
}

/**
 * GET /api/productos - Obtener todos los productos (para admin)
 */
export async function GET(request) {
  try {
    // Acepta cookie de sesión (web) o token Bearer de Clerk (app móvil).
    const { userId, isAdmin } = await authenticateRequest(request);

    if (!userId) {
      return NextResponse.json(
        { error: 'No autenticado' },
        { status: 401 }
      );
    }

    // Obtener parámetros de búsqueda
    const { searchParams } = new URL(request.url);
    const disponible = searchParams.get('disponible');

    // Crear cliente admin que bypasea RLS
    const supabase = createAdminClient();

    // Si es admin, traer todos los productos; si no, solo los del usuario
    let query = supabase
      .from('products')
      .select('*')
      .order('created_at', { ascending: false });

    if (!isAdmin) {
      query = query.eq('clerk_user_id', userId);
    }

    // Filtrar por disponibilidad si se solicita
    if (disponible === 'true') {
      query = query.eq('disponible', true).gt('stock', 0);
    }

    const { data, error } = await query;

    if (error) {
      console.error('❌ [API] Error obteniendo productos:', error);
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      );
    }

    console.log(`✅ [API] ${data?.length || 0} productos obtenidos`);

    // Devolver en formato esperado por el componente
    return NextResponse.json({
      productos: data || [],
      total: data?.length || 0
    });

  } catch (error) {
    console.error('❌ [API] Error inesperado:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/productos - Crear nuevo producto
 * Opcionalmente envía notificaciones a suscriptores
 */
export async function POST(request) {
  try {
    // Acepta cookie de sesión (web) o token Bearer de Clerk (app móvil).
    const { userId, isAdmin } = await authenticateRequest(request);

    if (!userId) {
      return NextResponse.json(
        { error: 'No autenticado' },
        { status: 401 }
      );
    }

    if (!isAdmin) {
      return NextResponse.json(
        { error: 'No autorizado: se requieren permisos de administrador' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { send_notifications = true, categorias, ...productoData } = body;

    // Si viene array de categorías, usar la primera como categoria principal
    if (categorias?.length > 0 && !productoData.categoria) {
      productoData.categoria = categorias[0];
    }

    // Crear cliente admin que bypasea RLS
    const supabase = createAdminClient();

    // D1/SQLite no genera UUID automáticamente — lo generamos aquí
    const newId = crypto.randomUUID();

    // D1/SQLite no rellena created_at si la columna no tiene DEFAULT.
    // Lo seteamos explícitamente para que "Productos Recientes" pueda
    // ordenar por fecha y los productos nuevos aparezcan primero.
    const nowIso = new Date().toISOString();

    // Insertar producto vinculado al usuario autenticado
    const { data, error } = await supabase
      .from('products')
      .insert([{
        id: newId,
        ...productoData,
        clerk_user_id: userId,
        created_at: productoData.created_at || nowIso,
      }])
      .select()
      .single();

    if (error) {
      console.error('❌ [API] Error creando producto:', error);
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      );
    }

    console.log('✅ [API] Producto creado:', data.id);

    // Avisos de producto nuevo: Telegram al admin + push a la app y a los
    // navegadores suscritos. Corre DESPUÉS de responder (after) para no hacer
    // esperar al panel. `send_notifications: false` lo desactiva.
    if (send_notifications && data) {
      after(() =>
        avisarPublicacion({
          tipo: 'producto',
          titulo: data.nombre,
          detalle: data.precio ? `$${Number(data.precio).toLocaleString('es-CO')}` : '',
          url: '/accesorios/' + (data.categoria || 'generales'),
          publico: data.activo !== 0 && data.activo !== false,
        })
      );
    }

    return NextResponse.json(data, { status: 201 });

  } catch (error) {
    console.error('❌ [API] Error inesperado:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}
