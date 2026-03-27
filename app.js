/**
 * ALTIM PORTAL CLOUD - Core Application Logic
 * Optimized for "My Home" dashboard architecture
 */

// --- CONFIGURATION ---
const APP_CONFIG = {
    DEFAULT_ADMIN: 'adelamatta@altim.es',
    DEFAULT_PASS: 'Altim-01'
};

// --- SUPABASE CONFIGURATION ---
// OBTÉN ESTOS DATOS DE TU PANEL DE SUPABASE (Settings > API)
const SUPABASE_URL = 'https://dcrhvmewmpgtmdswofxs.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRjcmh2bWV3bXBndG1kc3dvZnhzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzM0OTY1NTEsImV4cCI6MjA4OTA3MjU1MX0.PtpFXSHl1iOoqv19AEE_OYeI1CbmwKMcpgLH2i-r-Bw';

let supabaseClient = null;
if (SUPABASE_URL && SUPABASE_ANON_KEY) {
    supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    console.log("Supabase Connection Initialized");
}

// --- APPLICATION STATE ---
let state = {
    isLoggedIn: false,
    view: 'my-home',
    currentUser: null,
    users: [
        {
            email: 'adelamatta@altim.es',
            password: 'Altim-01',
            name: 'Alvaro',
            lastname: 'D.',
            role: 'Administrador',
            type: 'Altim',
            cliente: 'Altim',
            project: 'Portal Cloud',
            address: 'Calle Falsa 123',
            phone: '600000000',
            image: ''
        }
    ],
    clients: [],
    projects: [],
    kanbanFilter: 'All',
    expCalendarDate: new Date(),
    preCalendarDate: new Date()
};

// --- GLOBAL UTILS ---
const Toast = Swal.mixin({
    toast: true,
    position: 'top-end',
    showConfirmButton: false,
    timer: 3000,
    timerProgressBar: true,
    didOpen: (toast) => {
        toast.addEventListener('mouseenter', Swal.stopTimer)
        toast.addEventListener('mouseleave', Swal.resumeTimer)
    }
});

// --- DOCUMENT MANAGEMENT CONFIGURATION ---
const PHASE_DOC_TYPES = {
    GES: [
        'Presentación comité de seguimiento (táctico)',
        'Acta comité de seguimiento',
        'Presentación comité de dirección (táctico)',
        'Acta comité de dirección',
        'Acta de fin de fase',
        'Acta de aprobación de Sprint',
        'Acta de comité GO / NO-GO',
        'Pricing del proyecto',
        'Gestión de cambio'
    ],
    DES: ['Assessment', 'Oferta', 'Contrato', 'BOM SAP', 'DDA'],
    PRE: [
        'Kick-Off',
        'Matriz de comunicaciones',
        'Planificación del equipo Altim',
        'Plan de proyecto',
        'Preparación Ejemplos Workshops Sesiones Fit-To Stándar',
        'Video Kick-off',
        'Acta de Kick-off',
        'Traspaso comercial',
        'Presentación Midset'
    ],
    EXP: [
        'Cuestionarios Sesiones Fit-To-Estándar',
        'Preparación Fichero BTML',
        'Preparación Fichero Backlog',
        'Preparación fichero GAPS',
        'Videos de taller',
        'Presentación taller',
        'Acta de taller',
        'Estructura Organizativa',
        'Diseños de Desarrollos a medida',
        'Diseños técnicos'
    ],
    REA: [
        'Inventario de desarrollos a medida',
        'Ficheros de carga de datos',
        'Fichero de roles y autorizaciones',
        'Corte de operaciones y cut-over',
        'Documento de evidencias de pruebas',
        'Ficheros de pruebas automáticas'
    ],
    DEPLOY: ['Documento de Incidencias']
};

const PHASE_DOC_ICONS = {
    'Cuestionarios Sesiones Fit-To-Estándar': 'fa-question-circle',
    'Preparación Fichero BTML': 'fa-table',
    'Preparación Fichero Backlog': 'fa-list-check',
    'Preparación fichero GAPS': 'fa-exclamation-triangle',
    'Videos de taller': 'fa-video',
    'Presentación taller': 'fa-file-powerpoint',
    'Acta de taller': 'fa-file-signature',
    'Estructura Organizativa': 'fa-sitemap',
    'Diseños de Desarrollos a medida': 'fa-code',
    'Diseños técnicos': 'fa-cogs',
    // Fallback or others
    'default': 'fa-file-alt'
};

// --- DOM ELEMENTS ---
const elements = {
    authPage: document.getElementById('auth-page'),
    appPage: document.getElementById('app-page'),
    loginForm: document.getElementById('login-form'),
    myHomeView: document.getElementById('my-home-view'),
    moduleContainer: document.getElementById('module-container'),
    moduleContent: document.getElementById('module-content'),
    moduleTitle: document.getElementById('module-title'),
    backToHome: document.getElementById('back-to-home'),
    clock: document.getElementById('clock'),
    projectHeader: document.getElementById('current-project-header'),
    projectDesc: document.getElementById('current-project-desc'),
    timelineSteps: document.getElementById('timeline-steps'),
    todayMarker: document.getElementById('today-marker-container'),
    goLiveContainer: document.getElementById('go-live-container'),
    logoutBtn: document.getElementById('logout-btn'),
    profileBtn: document.getElementById('profile-btn')
};

window.addEventListener('unhandledrejection', function (event) {
    console.error('Unhandled rejection:', event.reason);
    if (window.Swal) Swal.fire('Error de Sistema', event.reason?.message || 'Error en proceso asíncrono', 'error');
});



// --- INITIALIZATION ---
function init() {
    console.log("--- ALTIM PORTAL INIT ---");
    loadState(); // Load saved project context
    setupInteraction();
    startClock();

    // Recover user session
    try {
        const savedUser = localStorage.getItem('altim_user');
        if (savedUser) {
            const user = JSON.parse(savedUser);
            login(user); // login() calls updateUIForUser()
        } else {
            updateUIForUser();
        }
    } catch (err) {
        console.error("Error al restaurar sesión:", err);
        localStorage.removeItem('altim_user');
    }
}

// --- INTERACTION SETUP ---
function setupInteraction() {
    // Login Handling
    if (elements.loginForm) {
        elements.loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = document.getElementById('email').value.trim();
            const pass = document.getElementById('password').value;
            console.log("Intento de login para:", email);

            // 1. Try Supabase Login (if connected)
            if (supabaseClient) {
                try {
                    console.log("Consultando Supabase...");
                    const { data, error } = await supabaseClient
                        .from('users')
                        .select('*')
                        .eq('email', email)
                        .eq('password', pass)
                        .maybeSingle();

                    if (data) {
                        console.log("Login exitoso vía Supabase");
                        login(data);
                        return;
                    }
                    if (error) {
                        console.error("Error detectado en Supabase:", error.message);
                    }
                } catch (err) {
                    console.error("Error crítico de conexión:", err);
                }
            }

            // 2. Fallback to Hardcoded Admin
            if (email === APP_CONFIG.DEFAULT_ADMIN && pass === APP_CONFIG.DEFAULT_PASS) {
                console.log("Login exitoso vía Hardcoded Fallback");
                const user = state.users.find(u => u.email === email);
                login(user);
            } else {
                console.warn("Credenciales no encontradas");
                alert('Credenciales inválidas. \n\nTips:\n1. Asegúrate de haber ejecutado db_setup.sql en Supabase.\n2. Verifica que el email/password sea adelamatta@altim.es / Altim-01');
            }
        });
    }

    // Title Card Clicks
    document.querySelectorAll('.title-card').forEach(card => {
        card.addEventListener('click', () => {
            const viewKey = card.getAttribute('data-view');
            openModule(viewKey);
        });
    });

    // Sidebar Items Click
    document.querySelectorAll('.nav-item').forEach(item => {
        item.addEventListener('click', () => {
            const moduleKey = item.getAttribute('data-module');
            if (moduleKey === 's4-link') {
                window.open('https://grupoastral.sharepoint.com/sites/S4HanaCLOUDPUBLICEDITION', '_blank');
            } else if (moduleKey === 'dashboard') {
                showView('my-home');
            } else if (moduleKey) {
                openModule(moduleKey);
            }
        });
    });

    // Back button
    if (elements.backToHome) {
        elements.backToHome.addEventListener('click', () => {
            showView('my-home');
        });
    }

    // Logout
    if (elements.logoutBtn) {
        elements.logoutBtn.addEventListener('click', logout);
    }

    // Profile Edit from Header
    if (elements.profileBtn) {
        elements.profileBtn.addEventListener('click', renderMyProfile);
    }
}

// --- CORE FUNCTIONS ---

function login(user) {
    if (!user) {
        console.error("Intento de login con usuario nulo");
        return;
    }

    console.log("Procesando login para:", user.email);
    // Normalizar campos (mapear first_name de DB a name de App)
    user.name = user.name || user.first_name || 'Usuario';
    user.lastname = user.lastname || user.last_name || '';

    state.isLoggedIn = true;
    state.currentUser = user;
    localStorage.setItem('altim_user', JSON.stringify(user));

    if (elements.authPage && elements.appPage) {
        elements.authPage.style.display = 'none';
        elements.appPage.style.display = 'flex';
        console.log("Interfaz cambiada a Modo APP");
    } else {
        console.error("Error: contenedores de página no encontrados", elements);
    }

    showView('my-home');
    updateUIForUser();
}

function logout() {
    state.isLoggedIn = false;
    state.currentUser = null;
    localStorage.removeItem('altim_user');
    elements.authPage.style.display = 'flex';
    elements.appPage.style.display = 'none';
}

function showView(viewKey) {
    state.view = viewKey;
    if (viewKey === 'my-home') {
        elements.myHomeView.classList.remove('hidden');
        elements.moduleContainer.classList.add('hidden');
        // Update Sidebar Active State
        document.querySelectorAll('.nav-item').forEach(item => {
            item.classList.toggle('active', item.getAttribute('data-module') === 'dashboard');
        });
    } else {
        elements.myHomeView.classList.add('hidden');
        elements.moduleContainer.classList.remove('hidden');
    }
}

function openModule(moduleKey) {
    state.activeModule = moduleKey;
    showView('module');

    // Update Sidebar Active State
    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.toggle('active', item.getAttribute('data-module') === moduleKey);
    });

    elements.moduleTitle.textContent = getModuleTitle(moduleKey);
    renderModuleContent(moduleKey);
}

function getModuleTitle(key) {
    const titles = {
        usu: 'Gestión de Usuarios',
        cli: 'Gestión de Clientes',
        mae: 'Mantenimiento de Maestros',
        prj: 'Selección de Proyecto',
        proy: 'Información del Proyecto',
        des: 'Fase Descubrir (DES)',
        pre: 'Fase Preparar (PRE)',
        exp: 'Fase Explorar (EXP)',
        rea: 'Fase Realizar (REA)',
        deploy: 'Fase Desplegar (DES)',
        eje: 'Fase Ejecutar (EJE)',
        doc: 'Documentación de Proyectos',
        ges: 'Gestión de Proyecto',
        tar: 'Gestión de Tareas',
        est: 'Estadística y Analíticas',
        mod: 'Log de Modificaciones'
    };
    return titles[key] || 'Módulo';
}
function renderModuleContent(key) {
    elements.moduleContent.innerHTML = ''; // Clear previous

    if (key === 'prj') renderProjectSelector();
    else if (key === 'proy') renderProjectInformation();
    else if (key === 'des') renderDiscoverPhase();
    else if (key === 'pre') initPreparePhase();
    else if (key === 'exp') renderExplorePhase();
    else if (key === 'rea') renderRealizePhase();
    else if (key === 'deploy') renderDeployPhase();
    else if (key === 'ges') renderGESModule();
    else if (key === 'tar') renderTaskManagement();
    else if (key === 'usu') renderUserManagement();
    else if (key === 'cli') renderClientManagement();
    else if (key === 'mae') renderMasterDataManagement();
    else if (key === 'doc') renderProjectDocumentation();
    else {
        elements.moduleContent.innerHTML = `
            <div class="card" style="animation: fadeIn 0.3s ease;">
                <h3>Módulo ${getModuleTitle(key)}</h3>
                <p>Implementación en curso según los requerimientos del documento maestro.</p>
            </div>
        `;
    }
}

// --- MODULE SPECIALIZATIONS ---

function renderProjectSelector() {
    elements.moduleContent.innerHTML = `
        <div class="card">
            ${renderPhaseHeader('PROYECTOS')}
            
            <div class="filter-row" style="margin-top:1.5rem">
                <div class="form-group" style="flex:1">
                    <label>Filtrar por Cliente</label>
                    <select id="prj-client-filter" onchange="loadProjectsList()">
                        <option value="">-- Todos los Clientes --</option>
                    </select>
                </div>
                <button class="btn" style="width:auto; margin-top:20px;" onclick="showProjectModal()">
                    <i class="fas fa-plus"></i> Nuevo Proyecto
                </button>
                <button class="btn btn-secondary" style="width:auto; margin-top:20px;" onclick="clearProjectSelection()">
                    <i class="fas fa-eraser"></i> Limpiar Selección
                </button>
            </div>

            <div class="table-container" id="prj-table-container">
                <p style="padding: 2rem; text-align: center; color: #666;"><i class="fas fa-spinner fa-spin"></i> Cargando proyectos...</p>
            </div>
        </div>
    `;
    loadProjectFilter();
    loadProjectsList();
}

async function loadProjectFilter() {
    if (!supabaseClient) return;
    const select = document.getElementById('prj-client-filter');
    if (!select) return;

    // Clear and reset filter
    select.innerHTML = '<option value="">-- Todos los Clientes --</option>';

    const { data } = await supabaseClient.from('clients').select('id, nombre_cliente').order('nombre_cliente');
    if (data) {
        data.forEach(c => {
            const opt = document.createElement('option');
            opt.value = c.id;
            opt.textContent = c.nombre_cliente;
            select.appendChild(opt);
        });
    }
}

window.loadProjectsList = async function () {
    const container = document.getElementById('prj-table-container');
    const clientId = document.getElementById('prj-client-filter').value;

    if (!supabaseClient) {
        container.innerHTML = '<p style="text-align:center; padding:1rem;">Error: No hay conexión con la base de datos.</p>';
        return;
    }

    const user = state.currentUser;
    if (!user) return;

    // --- FILTERING LOGIC ---
    let query = supabaseClient.from('cliente_proy').select('*, clients(nombre_cliente, abrev)');

    // Manage Role Visibility
    const isFullAccess = ['Administrador', 'Management'].includes(user.role);

    if (!isFullAccess) {
        // Fetch explicit project assignments
        const { data: proyAssign } = await supabaseClient
            .from('user_project_relation')
            .select('project_id')
            .eq('user_id', user.id);

        // Fetch client assignments
        const { data: clientAssign } = await supabaseClient
            .from('user_client_relation')
            .select('client_id')
            .eq('user_id', user.id);

        const projectIds = (proyAssign || []).map(a => a.project_id);
        const clientIds = (clientAssign || []).map(a => a.client_id);

        if (projectIds.length === 0 && clientIds.length === 0) {
            container.innerHTML = '<p style="text-align:center; padding:2rem; color:#999;">No tienes accesos asignados. Contacta con un Administrador o JP.</p>';
            return;
        }

        // Construct OR filter for Projects OR Clients
        const filters = [];
        if (projectIds.length > 0) filters.push(`id.in.(${projectIds.join(',')})`);
        if (clientIds.length > 0) filters.push(`client_id.in.(${clientIds.join(',')})`);

        query = query.or(filters.join(','));
    }

    if (clientId) query = query.eq('client_id', clientId);

    const { data, error } = await query.order('created_at', { ascending: false });

    if (error) {
        container.innerHTML = `<p>Error al cargar proyectos: ${error.message}</p>`;
        return;
    }

    container.innerHTML = `
        <table class="alv-table">
            <thead>
                <tr>
                    <th>Cliente</th>
                    <th>Abrev</th>
                    <th>ID Proyecto</th>
                    <th>Descripción</th>
                    <th>SharePoint URL</th>
                    <th>Estado</th>
                    <th>Acciones</th>
                </tr>
            </thead>
            <tbody>
                ${data.map(p => `
                    <tr class="${state.selectedProject?.id === p.id ? 'row-active' : ''}">
                        <td>${p.clients?.nombre_cliente || '-'}</td>
                        <td>${p.clients?.abrev || '-'}</td>
                        <td style="font-weight:700">${p.id_proyecto}</td>
                        <td>${p.descripcion_prj || '-'}</td>
                        <td>${p.sharepoint_url ? `<a href="${p.sharepoint_url}" target="_blank" style="color:var(--sap-blue)"><i class="fas fa-link"></i> Abrir SharePoint</a>` : '-'}</td>
                        <td>
                            ${state.selectedProject?.id === p.id
            ? '<span class="badge" style="background:#37E600">ACTIVO</span>'
            : '<span class="badge" style="background:#ccc">Inactivo</span>'}
                        </td>
                        <td>
                            <button class="btn-icon" title="Seleccionar" onclick="selectProjectFromTable('${p.id}')">
                                <i class="fas fa-check-circle" style="color:${state.selectedProject?.id === p.id ? '#37E600' : '#ddd'}"></i>
                            </button>
                            <button class="btn-icon" title="Editar" onclick="showProjectModal('${p.id}')">
                                <i class="fas fa-edit"></i>
                            </button>
                            <button class="btn-icon" title="Eliminar" onclick="deleteProject('${p.id}')">
                                <i class="fas fa-trash" style="color:#ff4444"></i>
                            </button>
                        </td>
                    </tr>
                `).join('')}
                ${data.length === 0 ? '<tr><td colspan="7" style="text-align:center">No hay proyectos para este cliente</td></tr>' : ''}
            </tbody>
        </table>
    `;
};

window.selectProjectFromTable = async function (id) {
    if (!supabaseClient) return;
    const { data, error } = await supabaseClient.from('cliente_proy')
        .select('*, clients(nombre_cliente)')
        .eq('id', id)
        .single();

    if (data) {
        state.selectedProject = {
            id: data.id,
            name: data.id_proyecto,
            client: data.clients.nombre_cliente,
            descripcion_prj: data.descripcion_prj,
            go_live_date: data.go_live_date,
            support_start_date: data.support_start_date,
            support_end_date: data.support_end_date,
            sharepoint_url: data.sharepoint_url,
            phase: 'Discover'
        };

        // Ensure the 6 phases exist for this project
        await ensureProjectPhases(data.id);

        saveState();
        updateUIForUser();
        loadProjectsList();
        Swal.fire('Proyecto Seleccionado', `Ahora estás trabajando en ${data.id_proyecto}`, 'success');
    }
};

window.clearProjectSelection = function () {
    state.selectedProject = null;
    saveState();
    updateUIForUser();
    if (state.activeModule === 'prj') loadProjectsList();
    Swal.fire('Selección Limpiada', 'Ya no hay ningún proyecto activo.', 'info');
};

window.deleteProject = async function (id) {
    const result = await Swal.fire({
        title: '¿Eliminar proyecto?',
        text: "Esta acción no se puede deshacer.",
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#ff4444'
    });

    if (result.isConfirmed) {
        const { error } = await supabaseClient.from('cliente_proy').delete().eq('id', id);
        if (error) {
            Swal.fire('Error', error.message, 'error');
        } else {
            if (state.selectedProject?.id === parseInt(id)) {
                state.selectedProject = null;
                saveState();
                updateUIForUser();
            }
            loadProjectsList();
            Swal.fire('Eliminado', 'El proyecto ha sido borrado.', 'success');
        }
    }
};

window.showProjectModal = async function (id = null) {
    let project = null;
    if (id) {
        const { data } = await supabaseClient.from('cliente_proy').select('*').eq('id', id).single();
        project = data;
    }

    const { data: clients } = await supabaseClient.from('clients').select('id, nombre_cliente');
    const clientOptions = (clients || []).map(c => `<option value="${c.id}" ${project?.client_id === c.id ? 'selected' : ''}>${c.nombre_cliente}</option>`).join('');

    const { value: formValues } = await Swal.fire({
        title: id ? 'Editar Proyecto' : 'Nuevo Proyecto',
        html: `
            <div style="text-align:left">
                <label>Cliente</label>
                <select id="swal-client" class="swal2-input" style="width:100%; margin: 10px 0;">
                    ${clientOptions}
                </select>
                <label>ID Proyecto (30 caracteres)</label>
                <input id="swal-id" class="swal2-input" placeholder="Ej: PRJ-001" maxlength="30" value="${project?.id_proyecto || ''}">
                <label>Descripción (40 caracteres)</label>
                <input id="swal-desc" class="swal2-input" placeholder="Breve descripción" maxlength="40" value="${project?.descripcion_prj || ''}">
                <label>URL de SharePoint</label>
                <input id="swal-sp" class="swal2-input" placeholder="https://altim.sharepoint.com/..." value="${project?.sharepoint_url || ''}">
            </div>
        `,
        focusConfirm: false,
        preConfirm: () => {
            return {
                client_id: document.getElementById('swal-client').value,
                id_proyecto: document.getElementById('swal-id').value,
                descripcion_prj: document.getElementById('swal-desc').value,
                sharepoint_url: document.getElementById('swal-sp').value
            }
        }
    });

    if (formValues) {
        if (id) {
            const { error } = await supabaseClient.from('cliente_proy').update(formValues).eq('id', id);
            if (error) {
                Swal.fire('Error', error.message, 'error');
            } else {
                // If editing the currently active project, update the session state too!
                if (state.selectedProject && state.selectedProject.id == id) {
                    state.selectedProject.sharepoint_url = formValues.sharepoint_url;
                    state.selectedProject.name = formValues.id_proyecto;
                    state.selectedProject.descripcion_prj = formValues.descripcion_prj;
                    saveState();
                    updateUIForUser();
                }
                loadProjectsList();
            }
        } else {
            const { error } = await supabaseClient.from('cliente_proy').insert([formValues]);
            if (error) Swal.fire('Error', error.message, 'error');
            else loadProjectsList();
        }
    }
}

async function ensureProjectPhases(projectId) {
    if (!supabaseClient) return;
    const phases = ['Descubrir', 'Preparar', 'Explorar', 'Realizar', 'Desplegar', 'Ejecutar'];
    const { data: existing } = await supabaseClient.from('project_phases').select('phase_name').eq('project_id', projectId);

    const existingNames = (existing || []).map(p => p.phase_name);
    const toInsert = phases.filter(p => !existingNames.includes(p)).map(p => ({
        project_id: projectId,
        phase_name: p,
        progress: 0
    }));

    if (toInsert.length > 0) {
        await supabaseClient.from('project_phases').insert(toInsert);
    }
}

function updateUIForUser() {
    // Update profile pic, name, roles etc.
    if (state.currentUser) {
        const userDisplay = document.querySelector('.user-info h4');
        const roleDisplay = document.querySelector('.user-info p');
        const fullName = (state.currentUser.first_name || state.currentUser.name || '') + ' ' + (state.currentUser.last_name || state.currentUser.lastname || '');

        // Sidebar update
        if (userDisplay) userDisplay.textContent = fullName;
        if (roleDisplay) roleDisplay.textContent = state.currentUser.role || state.currentUser.type || '';

        // Header update
        const headerName = document.getElementById('header-user-name');
        const headerRole = document.getElementById('header-user-role');
        if (headerName) headerName.textContent = fullName;
        if (headerRole) headerRole.textContent = state.currentUser.role || state.currentUser.type || '';

        // Profile Image update (Header)
        const profileBtn = document.getElementById('profile-btn');
        const userImg = state.currentUser.profile_image || state.currentUser.image;
        if (profileBtn) {
            if (userImg) {
                profileBtn.innerHTML = `<img src="${userImg}" alt="Perfil" style="width: 40px; height: 40px; border-radius: 50%; object-fit: cover; border: 2px solid #ccc;">`;
            } else {
                profileBtn.innerHTML = '<i class="fas fa-user-circle"></i>';
            }
        }

        // Sidebar Avatar update
        const sidebarAvatar = document.querySelector('.user-avatar');
        if (sidebarAvatar) {
            if (userImg) {
                sidebarAvatar.style.backgroundImage = `url(${userImg})`;
                sidebarAvatar.style.backgroundSize = 'cover';
                sidebarAvatar.style.backgroundPosition = 'center';
            } else {
                sidebarAvatar.style.backgroundImage = 'none';
            }
        }
    }

    // Update Project Context Header & Timeline
    if (state.selectedProject) {
        if (elements.projectHeader) elements.projectHeader.textContent = state.selectedProject.name;
        const descEl = document.getElementById('current-project-desc');
        if (descEl) descEl.textContent = state.selectedProject.descripcion_prj || '';
        updateTimeline();
        updateDashboardKPIs();
    } else {
        if (elements.projectHeader) elements.projectHeader.textContent = 'Seleccionar Proyecto';
        const descEl = document.getElementById('current-project-desc');
        if (descEl) descEl.textContent = '';
        updateTimeline();
    }

    // Populate Dashboard KPIs (TITLES)
    loadDashboardKPIs();
}

async function loadDashboardKPIs() {
    if (!supabaseClient) {
        if (document.getElementById('kpi-usu')) document.getElementById('kpi-usu').textContent = (state.users || []).length;
        if (document.getElementById('kpi-cli')) document.getElementById('kpi-cli').textContent = (state.clients || []).length;
        return;
    }

    try {
        const { count: userCount } = await supabaseClient.from('users').select('*', { count: 'exact', head: true });
        const { count: clientCount } = await supabaseClient.from('clients').select('*', { count: 'exact', head: true });

        if (document.getElementById('kpi-usu') && userCount !== null) document.getElementById('kpi-usu').textContent = userCount;
        if (document.getElementById('kpi-cli') && clientCount !== null) document.getElementById('kpi-cli').textContent = clientCount;
    } catch (e) {
        console.error("Error loading dashboard KPIs", e);
    }
}

function updateTimeline() {
    if (!elements.timelineSteps) return;

    if (!state.selectedProject) {
        elements.timelineSteps.innerHTML = '';
        elements.todayMarker.innerHTML = '';
        elements.goLiveContainer.innerHTML = '';
        return;
    }

    loadTimelineData();
}

async function loadTimelineData() {
    if (!supabaseClient || !state.selectedProject) return;

    let { data: phasesData } = await supabaseClient
        .from('project_phases')
        .select('*')
        .eq('project_id', state.selectedProject.id)
        .order('id', { ascending: true });

    // Auto-init if empty
    if (!phasesData || phasesData.length === 0) {
        await ensureProjectPhases(state.selectedProject.id);
        const { data: retry } = await supabaseClient
            .from('project_phases')
            .select('*')
            .eq('project_id', state.selectedProject.id)
            .order('id', { ascending: true });
        phasesData = retry;
    }

    const { data: projectData } = await supabaseClient
        .from('cliente_proy')
        .select('go_live_date')
        .eq('id', state.selectedProject.id)
        .maybeSingle();

    if (!phasesData || phasesData.length === 0) return;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let html = '';
    let currentPhaseIdx = -1;

    const abbrMap = {
        'Descubrir': 'DES',
        'Preparar': 'PRE',
        'Explorar': 'EXP',
        'Realizar': 'REA',
        'Desplegar': 'DPL',
        'Ejecutar': 'EJE'
    };

    (phasesData || []).forEach((p, index) => {
        const start = p.start_date ? new Date(p.start_date) : null;
        const end = p.end_date ? new Date(p.end_date) : null;
        if (start) start.setHours(0, 0, 0, 0);
        if (end) end.setHours(23, 59, 59, 999);

        let statusClass = '';
        if (p.progress === 100) statusClass = 'completed';

        // Detect current phase by date
        if (start && end && today >= start && today <= end) {
            statusClass += ' active';
            currentPhaseIdx = index;
        }

        const abbr = abbrMap[p.phase_name] || p.phase_name.substring(0, 3).toUpperCase();

        html += `
            <div class="timeline-node ${statusClass}" title="${p.phase_name} (${p.progress}%)">
                <div class="node-circle">
                    <span class="node-abbr">${abbr}</span>
                </div>
                <div class="node-info">
                    <span class="node-label">${p.phase_name}</span>
                    <span class="node-date">${p.start_date ? formatDate(p.start_date) : ''} - ${p.end_date ? formatDate(p.end_date) : ''}</span>
                </div>
            </div>
        `;
    });

    elements.timelineSteps.className = 'timeline-circles';
    elements.timelineSteps.innerHTML = html;

    // Today Marker
    if (currentPhaseIdx !== -1 && phasesData && phasesData.length > 0) {
        const stepsCount = phasesData.length;
        const stepWidth = 100 / stepsCount;
        const leftPos = (currentPhaseIdx * stepWidth) + (stepWidth / 2);
        elements.todayMarker.innerHTML = `<div class="today-marker" style="left:${leftPos}%">HOY</div>`;
    } else {
        elements.todayMarker.innerHTML = '';
    }

    // Go-Live Indicator
    if (projectData?.go_live_date) {
        elements.goLiveContainer.innerHTML = `
            <div class="go-live-indicator">
                <i class="fas fa-flag-checkered"></i> GO-LIVE: ${formatDate(projectData.go_live_date)}
            </div>
        `;
    } else {
        elements.goLiveContainer.innerHTML = '';
    }
} // Close loadTimelineData

function formatDate(dateStr) {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    return d.toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit' });
}

// --- MODULE: PROJECT INFORMATION (PROY) ---
async function renderProjectInformation() {
    if (!state.selectedProject) {
        elements.moduleContent.innerHTML = `
            <div class="card" style="text-align:center; padding: 3rem;">
                <i class="fas fa-project-diagram fa-3x" style="color:#ddd; margin-bottom:1rem;"></i>
                <h3>No hay proyecto seleccionado</h3>
                <p>Por favor, selecciona un proyecto en el módulo <strong>PRJ</strong> para ver sus detalles.</p>
                <button class="btn" style="width:auto; margin-top:1rem;" onclick="openModule('prj')">Ir a Selección de Proyecto</button>
            </div>
        `;
        return;
    }

    elements.moduleContent.innerHTML = `
        <div class="card">
            ${renderPhaseHeader('INFORMACIÓN DE PROYECTO')}
            
            <div class="project-details-grid" style="display:grid; grid-template-columns: repeat(3, 1fr); gap:1.5rem; margin-top:2rem;">
                <div class="info-box">
                    <label style="font-size:0.7rem; color:#999; font-weight:800; text-transform:uppercase;">Fecha GO-LIVE</label>
                    <input type="date" id="proy-golive" class="form-control" value="${state.selectedProject.go_live_date || ''}" onchange="updateProjectDates()">
                </div>
                <div class="info-box">
                    <label style="font-size:0.7rem; color:#999; font-weight:800; text-transform:uppercase;">Inicio Soporte</label>
                    <input type="date" id="proy-sup-start" class="form-control" value="${state.selectedProject.support_start_date || ''}" onchange="updateProjectDates()">
                </div>
                <div class="info-box">
                    <label style="font-size:0.7rem; color:#999; font-weight:800; text-transform:uppercase;">Fin Soporte</label>
                    <input type="date" id="proy-sup-end" class="form-control" value="${state.selectedProject.support_end_date || ''}" onchange="updateProjectDates()">
                </div>
            </div>

            <h3 style="margin-top:2.5rem; border-bottom: 2px solid #eef2f3; padding-bottom:0.5rem;">CRONOGRAMA DE FASES (ALV)</h3>
            <div class="table-container" id="proy-phases-table">
                <p style="text-align:center; padding:2rem;"><i class="fas fa-spinner fa-spin"></i> Cargando cronograma...</p>
            </div>
        </div>
    `;
    loadProjectPhasesTable();
}

async function loadProjectPhasesTable() {
    if (!supabaseClient || !state.selectedProject) return;
    const container = document.getElementById('proy-phases-table');
    if (!container) return;

    let { data: phases, error } = await supabaseClient
        .from('project_phases')
        .select('*')
        .eq('project_id', state.selectedProject.id)
        .order('id', { ascending: true });

    // Auto-init if empty
    if (!phases || phases.length === 0) {
        await ensureProjectPhases(state.selectedProject.id);
        const { data: retry } = await supabaseClient
            .from('project_phases')
            .select('*')
            .eq('project_id', state.selectedProject.id)
            .order('id', { ascending: true });
        phases = retry;
    }

    if (error) {
        container.innerHTML = `<p>Error: ${error.message}</p>`;
        return;
    }

    container.innerHTML = `
        <table class="alv-table">
            <thead>
                <tr>
                    <th>Fase</th>
                    <th>F. Inicio</th>
                    <th>F. Fin</th>
                    <th>Nueva F. Inicio</th>
                    <th>Nueva F. Fin</th>
                    <th>Progreso</th>
                    <th>Acciones</th>
                </tr>
            </thead>
            <tbody>
                ${(phases || []).map(p => `
                    <tr>
                        <td style="font-weight:700">${p.phase_name}</td>
                        <td>${p.start_date || '-'}</td>
                        <td>${p.end_date || '-'}</td>
                        <td style="color:var(--primary-color)">${p.new_start_date || '-'}</td>
                        <td style="color:var(--primary-color)">${p.new_end_date || '-'}</td>
                        <td>
                            <div style="display:flex; align-items:center; gap:10px;">
                                <div style="flex:1; height:8px; background:#eee; border-radius:4px; overflow:hidden;">
                                    <div style="width:${p.progress}%; height:100%; background:${p.progress === 100 ? '#37E600' : 'var(--primary-color)'}"></div>
                                </div>
                                <span style="font-size:0.75rem; font-weight:700;">${p.progress}%</span>
                            </div>
                        </td>
                        <td>
                            <button class="btn-icon" title="Editar Fase" onclick="showPhaseModal('${p.id}')">
                                <i class="fas fa-edit"></i>
                            </button>
                        </td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    `;
}

window.updateProjectDates = async function () {
    const gl = document.getElementById('proy-golive').value;
    const ss = document.getElementById('proy-sup-start').value;
    const se = document.getElementById('proy-sup-end').value;

    const { error } = await supabaseClient.from('cliente_proy').update({
        go_live_date: gl || null,
        support_start_date: ss || null,
        support_end_date: se || null
    }).eq('id', state.selectedProject.id);

    if (error) {
        Swal.fire('Error', error.message, 'error');
    } else {
        state.selectedProject.go_live_date = gl;
        state.selectedProject.support_start_date = ss;
        state.selectedProject.support_end_date = se;
        saveState();
        loadTimelineData(); // Refresh header
        Toast.fire({ icon: 'success', title: 'Fechas actualizadas' });
    }
};

window.showPhaseModal = async function (id) {
    const { data: phase } = await supabaseClient.from('project_phases').select('*').eq('id', id).single();

    const { value: formValues } = await Swal.fire({
        title: `Editar Fase: ${phase.phase_name}`,
        html: `
            <div style="text-align:left; display:grid; grid-template-columns: 1fr 1fr; gap:10px;">
                <div class="form-group">
                    <label>F. Inicio</label>
                    <input type="date" id="swal-start" class="swal2-input" value="${phase.start_date || ''}">
                </div>
                <div class="form-group">
                    <label>F. Fin</label>
                    <input type="date" id="swal-end" class="swal2-input" value="${phase.end_date || ''}">
                </div>
                <div class="form-group">
                    <label>Nueva F. Inicio</label>
                    <input type="date" id="swal-nstart" class="swal2-input" value="${phase.new_start_date || ''}">
                </div>
                <div class="form-group">
                    <label>Nueva F. Fin</label>
                    <input type="date" id="swal-nend" class="swal2-input" value="${phase.new_end_date || ''}">
                </div>
                <div class="form-group" style="grid-column: span 2;">
                    <label>Progreso (%)</label>
                    <input type="number" id="swal-progress" class="swal2-input" min="0" max="100" value="${phase.progress || 0}">
                </div>
                <div class="form-group" style="grid-column: span 2;">
                    <label>Comentarios</label>
                    <textarea id="swal-comments" class="swal2-input" style="height:80px;">${phase.comments || ''}</textarea>
                </div>
            </div>
        `,
        focusConfirm: false,
        showCancelButton: true,
        confirmButtonText: 'Guardar',
        cancelButtonText: 'Cancelar',
        preConfirm: () => {
            return {
                start_date: document.getElementById('swal-start').value,
                end_date: document.getElementById('swal-end').value,
                new_start_date: document.getElementById('swal-nstart').value,
                new_end_date: document.getElementById('swal-nend').value,
                progress: parseInt(document.getElementById('swal-progress').value),
                comments: document.getElementById('swal-comments').value
            }
        }
    });

    if (formValues) {
        const { error } = await supabaseClient
            .from('project_phases')
            .update(formValues)
            .eq('id', id);

        if (error) {
            Swal.fire('Error', error.message, 'error');
        } else {
            loadProjectPhasesTable();
            loadTimelineData();
            Toast.fire({ icon: 'success', title: 'Fase actualizada' });
        }
    }
};

// --- UTILITIES ---

function startClock() {
    setInterval(() => {
        const now = new Date();
        if (elements.clock) elements.clock.textContent = now.toLocaleTimeString('es-ES');
    }, 1000);
}

function saveState() {
    localStorage.setItem('altim_app_state', JSON.stringify({
        selectedProject: state.selectedProject
    }));
}

function loadState() {
    try {
        const saved = localStorage.getItem('altim_app_state');
        if (saved) {
            const parsed = JSON.parse(saved);
            state.selectedProject = parsed.selectedProject;

            // Background refresh to catch new DB fields (like sharepoint_url) on reload
            if (state.selectedProject && supabaseClient) {
                supabaseClient.from('cliente_proy')
                    .select('*, clients(nombre_cliente)')
                    .eq('id', state.selectedProject.id)
                    .single()
                    .then(({ data }) => {
                        if (data) {
                            state.selectedProject = {
                                ...state.selectedProject,
                                sharepoint_url: data.sharepoint_url,
                                name: data.id_proyecto,
                                descripcion_prj: data.descripcion_prj,
                                client: data.clients?.nombre_cliente || state.selectedProject.client
                            };
                            saveState(); // Update local storage with fresh data
                            updateUIForUser(); // Update headers and visual indicators
                        }
                    }).catch(err => console.error("Background state refresh error:", err));
            }
        }
    } catch (e) {
        console.error("Error loading state:", e);
    }
}

function renderPhaseHeader(title) {
    if (!state.selectedProject) return `<h2>${title}</h2>`;

    const spLink = state.selectedProject.sharepoint_url
        ? `<a href="${state.selectedProject.sharepoint_url}" target="_blank" style="margin-left: 10px; color: var(--sap-blue); text-decoration: none;" title="Abrir SharePoint del Proyecto"><i class="fas fa-external-link-alt"></i></a>`
        : '';

    return `
        <div class="phase-header-wrapper">
            <div class="phase-context-header">
                <div class="context-item">
                    <span class="label">CLIENTE</span>
                    <span class="value">${state.selectedProject.client}</span>
                </div>
                <div class="context-item">
                    <span class="label">PROYECTO</span>
                    <span class="value">${state.selectedProject.name}${spLink}</span>
                </div>
                <div class="context-item" style="margin-left:auto; text-align:right;">
                    <span class="label">FASE ACTUAL</span>
                    <span class="value" style="color:var(--sap-blue)">${title.toUpperCase()}</span>
                </div>
            </div>
        </div>
    `;
}

// --- MODULE: DISCOVER FASE (DES) ---
async function renderDiscoverPhase() {
    if (!state.selectedProject) {
        elements.moduleContent.innerHTML = '<div class="card"><h3>Atención</h3><p>Por favor, selecciona primero un proyecto desde el módulo PRJ.</p></div>';
        return;
    }

    const types = PHASE_DOC_TYPES.DES;
    const counts = await getDocCountsByPhase('DES');

    elements.moduleContent.innerHTML = `
        ${renderPhaseHeader('Fase Descubrir (DES)')}
        <div class="card">
            <p class="auth-subtitle">Gestión de documentación inicial mediante enlaces a SharePoint.</p>
            <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(130px, 1fr)); gap: 0.75rem; margin-top: 1.5rem;">
                ${types.map(type => renderDocTypeButton('DES', type, counts[type] || 0)).join('')}
            </div>
            
            <div style="margin-top: 3rem;">
                <h4><i class="fas fa-list"></i> Histórico de Documentación (DES)</h4>
                <div id="des-doc-table-container"></div>
            </div>
        </div>
    `;
    loadPhaseDocumentsTable('DES', 'des-doc-table-container');
}

async function renderExplorePhase() {
    if (!state.selectedProject) {
        elements.moduleContent.innerHTML = '<div class="card"><h3>Atención</h3><p>Por favor, selecciona primero un proyecto desde el módulo PRJ.</p></div>';
        return;
    }

    const phaseId = 'EXP';
    const counts = await getDocCountsByPhase(phaseId);
    const types = PHASE_DOC_TYPES[phaseId] || [];

    elements.moduleContent.innerHTML = `
        ${renderPhaseHeader('Fase Explorar (EXP)')}
        
        <!-- PARTE 1 -->
        <div class="card" style="margin-bottom: 2rem; border-left: 4px solid var(--sap-blue);">
            <h3 style="color:var(--sap-blue); margin-bottom:1rem; display:flex; align-items:center; gap:10px;">
                <i class="fas fa-file-alt"></i> PARTE 1: Documentación
            </h3>
            <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(130px, 1fr)); gap: 0.75rem; margin-top: 1rem;">
                ${types.map(type => renderDocTypeButton(phaseId, type, counts[type] || 0)).join('')}
            </div>
            <div style="margin-top: 2rem;">
                <h4 style="font-size:0.85rem; color:#666;"><i class="fas fa-history"></i> Histórico de Documentación (${phaseId})</h4>
                <div id="exp-doc-table-container"></div>
            </div>
        </div>

        <!-- PARTE 2 -->
        <div class="card" style="margin-bottom: 2rem; border-left: 4px solid #ff9800;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:1.5rem;">
                <h3 style="color:#ff9800; margin-bottom:0; display:flex; align-items:center; gap:10px;">
                    <i class="fas fa-users"></i> PARTE 2: Talleres
                </h3>
                <div class="calendar-navigation" style="display:flex; align-items:center; gap:10px;">
                    <button class="btn btn-outline" style="width:auto; padding:0.4rem 0.8rem;" onclick="window.changeExpMonth(-1)"><i class="fas fa-chevron-left"></i></button>
                    <span id="exp-calendar-month-label" style="font-weight:700; min-width:120px; text-align:center; text-transform:capitalize;">-</span>
                    <button class="btn btn-outline" style="width:auto; padding:0.4rem 0.8rem;" onclick="window.changeExpMonth(1)"><i class="fas fa-chevron-right"></i></button>
                </div>
            </div>
            
            <div id="exp-calendar-grid" class="calendar-grid" style="min-height: 600px; border:1px solid #eee; border-radius:8px;">
                <!-- Monthly grid rendered here -->
            </div>
            
            <p style="color:#999; font-style:italic; margin-top:1rem; font-size:0.8rem;">
                <i class="fas fa-info-circle"></i> Haz clic en un día para programar un taller Fit-To-Standard.
            </p>
        </div>

        <!-- PARTE 3 -->
        <div class="card" style="margin-bottom: 2rem; border-left: 4px solid #f44336;">
            <h3 style="color:#f44336; margin-bottom:1rem; display:flex; align-items:center; gap:10px;">
                <i class="fas fa-list-ul"></i> PARTE 3: Backlog y Gaps
            </h3>
            <div style="padding: 2rem; text-align: center; border: 1px dashed #eee; background: #fafafa; border-radius: 8px;">
                <i class="fas fa-clipboard-list" style="font-size: 2rem; color: #ccc; margin-bottom: 1rem;"></i>
                <p style="color:#999; font-style:italic;">Sección en desarrollo: Gestión de Backlog y análisis de Gaps identificados.</p>
            </div>
        </div>

        <!-- PARTE 4 -->
        <div class="card" style="border-left: 4px solid #9c27b0;">
            <h3 style="color:#9c27b0; margin-bottom:1rem; display:flex; align-items:center; gap:10px;">
                <i class="fas fa-drafting-compass"></i> PARTE 4: Diseños
            </h3>
            <div style="padding: 2rem; text-align: center; border: 1px dashed #eee; background: #fafafa; border-radius: 8px;">
                <i class="fas fa-pencil-ruler" style="font-size: 2rem; color: #ccc; margin-bottom: 1rem;"></i>
                <p style="color:#999; font-style:italic;">Sección en desarrollo: Seguimiento de Diseños Funcionales y Técnicos.</p>
            </div>
        </div>
    `;
    loadPhaseDocumentsTable(phaseId, `exp-doc-table-container`);
    await renderExpCalendar();
}

window.changeExpMonth = function (offset) {
    state.expCalendarDate.setMonth(state.expCalendarDate.getMonth() + offset);
    renderExpCalendar();
};

async function renderExpCalendar() {
    const grid = document.getElementById('exp-calendar-grid');
    const label = document.getElementById('exp-calendar-month-label');
    if (!grid || !label) return;

    const baseDate = state.expCalendarDate;
    const year = baseDate.getFullYear();
    const month = baseDate.getMonth();

    // label: Mes Año (Capitalized)
    const monthName = baseDate.toLocaleString('es-ES', { month: 'long' });
    label.textContent = `${monthName} ${year}`;

    // Header cells (Lun-Dom)
    let html = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map(d => `<div class="calendar-day header-day" style="height:35px !important">${d}</div>`).join('');

    // First day of month
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);

    // Lead-in empty days (Monday=1, Sunday=0 -> Adjust to Monday=0, Sunday=6)
    let firstDayIdx = firstDay.getDay();
    let leadingEmpty = firstDayIdx === 0 ? 6 : firstDayIdx - 1;

    for (let i = 0; i < leadingEmpty; i++) {
        html += `<div class="calendar-day padding-day" style="min-height:80px"></div>`;
    }

    // Fetch Workshops and Documents for this project
    let workshops = [];
    let docs = [];
    if (supabaseClient && state.selectedProject) {
        // 1. Fetch Workshops
        const { data: wsData } = await supabaseClient
            .from('project_workshops')
            .select('*')
            .eq('project_id', state.selectedProject.id);
        workshops = wsData || [];

        // 2. Fetch Documents for EXP phase to show icons (including ID and URL)
        const { data: docData } = await supabaseClient
            .from('documentos')
            .select('id, tipo_documento, nombre_taller, url')
            .eq('proyecto', state.selectedProject.id_proyecto || state.selectedProject.name)
            .eq('id_fase', 'EXP');
        docs = docData || [];
    }

    // Days of the month
    for (let d = 1; d <= lastDay.getDate(); d++) {
        const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        const isToday = new Date().toDateString() === new Date(year, month, d).toDateString();

        const dayWorkshops = workshops.filter(w => w.scheduled_date === dateStr);

        html += `
            <div class="calendar-day ${isToday ? 'today' : ''}" style="min-height:80px">
                <span class="day-number">${d}</span>
                <div class="day-content" id="exp-day-${year}-${month + 1}-${d}">
                    ${dayWorkshops.map(w => {
            // Filter docs linked to this workshop
            const wsDocs = docs.filter(doc => doc.nombre_taller === (w.group_id || w.id_grupo));
            const docIcons = wsDocs.map(doc =>
                `<i class="fas ${PHASE_DOC_ICONS[doc.tipo_documento] || PHASE_DOC_ICONS.default}" 
                                title="${doc.tipo_documento}" 
                                onclick="window.openDocUrlPopup(${doc.id})"
                                style="font-size:0.65rem; margin-right:4px; color:rgba(255,255,255,0.9); cursor:pointer;"></i>`
            ).join('');

            return `
                            <div class="agenda-item ws-color-${w.color_idx || 0}" style="cursor: default; display:flex; flex-direction:column; gap:2px; height:auto; min-height:24px; padding:4px 6px;">
                                <span style="font-weight:700; line-height:1.1;">${w.group_name || w.group_id}</span>
                                <div style="display:flex; flex-wrap:wrap; gap:2px; margin-top:2px;">${docIcons}</div>
                            </div>
                        `;
        }).join('')}
                </div>
            </div>
        `;
    }

    grid.innerHTML = html;
}

window.openDocUrlPopup = async function (docId) {
    if (!supabaseClient) return;
    const { data: doc, error } = await supabaseClient.from('documentos').select('*').eq('id', docId).single();
    if (error || !doc) return;

    Swal.fire({
        title: doc.tipo_documento,
        html: `
            <div style="text-align:left; font-size: 0.9rem;">
                <p><b>Referencia:</b> ${doc.nombre_taller || '-'}</p>
                <p><b>Fecha:</b> ${new Date(doc.fecha).toLocaleDateString()}</p>
                <p><b>URL:</b> <br><small style="word-break: break-all; color: #0070f2; line-height:1.1;">${doc.url || 'Sin URL'}</small></p>
            </div>
        `,
        icon: 'info',
        showCancelButton: true,
        confirmButtonText: '<i class="fas fa-external-link-alt"></i> Abrir Documento',
        cancelButtonText: 'Cerrar',
        confirmButtonColor: '#0070f2'
    }).then((result) => {
        if (result.isConfirmed && doc.url) {
            window.open(doc.url, '_blank');
        }
    });
};
function renderRealizePhase() { renderGenericPhaseModule('REA', 'Fase Realizar (REA)'); }
function renderDeployPhase() { renderGenericPhaseModule('DEPLOY', 'Fase Desplegar (DES)'); }

async function renderGenericPhaseModule(phaseId, title) {
    if (!state.selectedProject) {
        elements.moduleContent.innerHTML = '<div class="card"><h3>Atención</h3><p>Por favor, selecciona primero un proyecto desde el módulo PRJ.</p></div>';
        return;
    }

    // Fetch counts for this phase
    const counts = await getDocCountsByPhase(phaseId);
    const types = PHASE_DOC_TYPES[phaseId] || [];

    elements.moduleContent.innerHTML = `
        ${renderPhaseHeader(title)}
        <div class="card">
            <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(130px, 1fr)); gap: 0.75rem; margin-top: 1rem;">
                ${types.map(type => renderDocTypeButton(phaseId, type, counts[type] || 0)).join('')}
            </div>
            <div style="margin-top: 3rem;">
                <h4><i class="fas fa-list"></i> Histórico de Documentación (${phaseId})</h4>
                <div id="${phaseId.toLowerCase()}-doc-table-container"></div>
            </div>
        </div>
    `;
    loadPhaseDocumentsTable(phaseId, `${phaseId.toLowerCase()}-doc-table-container`);
}

async function getDocCountsByPhase(phaseId) {
    if (!supabaseClient || !state.selectedProject) return {};
    const projectFilter = state.selectedProject.id_proyecto || state.selectedProject.name;
    const { data } = await supabaseClient
        .from('documentos')
        .select('tipo_documento')
        .eq('proyecto', projectFilter)
        .eq('id_fase', phaseId);

    const counts = {};
    if (data) {
        data.forEach(d => {
            counts[d.tipo_documento] = (counts[d.tipo_documento] || 0) + 1;
        });
    }
    return counts;
}

function renderDocTypeButton(phaseId, type, count) {
    const badge = count > 0 ? `<div class="doc-count-badge">${count}</div>` : '';
    return `
        <button class="btn btn-outline btn-doc-type" onclick="openDocumentModal('${phaseId}', '${type}')">
            ${badge}
            <i class="fas fa-link" style="font-size: 1.2rem; color: var(--sap-blue)"></i>
            <span style="font-size: 0.75rem; text-align:center; line-height:1.1;">${type}</span>
        </button>
    `;
}

function setupDragAndDrop() {
    document.querySelectorAll('.drop-zone').forEach(zone => {
        zone.addEventListener('dragover', (e) => { e.preventDefault(); zone.classList.add('dragover'); });
        zone.addEventListener('dragleave', () => { zone.classList.remove('dragover'); });
        zone.addEventListener('drop', (e) => {
            e.preventDefault();
            zone.classList.remove('dragover');
            handleFileUpload(zone.getAttribute('data-category'), e.dataTransfer.files);
        });
    });
}

function handleFileUpload(category, files) {
    console.log(`Subiendo ${files.length} archivos a categoría ${category} para el proyecto ${state.selectedProject.id} `);
    alert(`Archivos subidos a Sharepoint(Simulado) / ${category} `);
}

// --- MODULE: PREPARE FASE (PRE) ---
async function initPreparePhase() {
    if (!state.selectedProject) {
        elements.moduleContent.innerHTML = '<div class="card"><h3>Atención</h3><p>Por favor, selecciona primero un proyecto desde el módulo PRJ.</p></div>';
        return;
    }

    const isAdmin = ['Administrador', 'Management', 'jefe de proyecto'].includes(state.currentUser.role);
    const types = PHASE_DOC_TYPES.PRE;
    const counts = await getDocCountsByPhase('PRE');

    elements.moduleContent.innerHTML = `
        ${renderPhaseHeader('Fase Preparar (PRE)')}
    <div class="pre-module-layout">
        <!-- Part 1: Documentación -->
         <section class="pre-section card">
            <div class="section-header">
                <h3><i class="fas fa-file-alt"></i> Parte 1: Documentación</h3>
            </div>
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 1rem; margin-top: 1rem;">
                ${types.map(type => renderDocTypeButton('PRE', type, counts[type] || 0)).join('')}
            </div>
            <div style="margin-top: 2rem;">
                <div id="pre-doc-table-container"></div>
            </div>
        </section>

        <!-- Part 2: Agenda & Workshops -->
        <section class="pre-section card">
            <div class="section-header" style="display:flex; justify-content:space-between; align-items:center;">
                <div>
                    <h3><i class="fas fa-calendar-alt"></i> Parte 2: Agenda y Talleres</h3>
                    <p class="section-subtitle">Gestión de sesiones de talleres para el proyecto.</p>
                </div>
                <div class="agenda-controls">
                    <button class="btn btn-outline" onclick="saveAgendaState()">Guardar Estado</button>
                    <button class="btn" id="activate-groups-btn" onclick="toggleGroupsStatus()">Activar Grupos</button>
                </div>
            </div>

            <div class="agenda-container">
                <!-- Workshop Selection -->
                <div class="workshop-panel">
                    <div class="panel-header">
                        <h4>Talleres Disponibles (${state.selectedProject.id})</h4>
                        <div class="group-tools">
                            <button onclick="createNewGroup()" title="Nuevo Grupo WS"><i class="fas fa-plus"></i></button>
                        </div>
                    </div>
                    <div class="workshop-grouping-area" id="workshop-group-list">
                        <!-- Dynamically loaded master_best_practice -->
                    </div>
                </div>

                <!-- Visual Calendar -->
                <div class="calendar-panel">
                    <div class="calendar-header-info" style="display:flex; justify-content:space-between; align-items:center; padding:10px;">
                        <span id="calendar-date-range" style="font-weight:700; text-transform:capitalize;">Cargando fechas...</span>
                        <div class="calendar-navigation" style="display:flex; gap:10px;">
                            <button class="btn btn-outline" style="width:auto; padding:0.4rem 0.8rem;" onclick="window.changePreMonth(-1)"><i class="fas fa-chevron-left"></i></button>
                            <button class="btn btn-outline" style="width:auto; padding:0.4rem 0.8rem;" onclick="window.changePreMonth(1)"><i class="fas fa-chevron-right"></i></button>
                        </div>
                    </div>
                    <div id="pre-calendar-grid" class="calendar-grid">
                        <!-- Rendered daily (Monthly View) -->
                    </div>
                </div>
            </div>

            <!-- New Summary Table -->
            <div id="pre-agenda-summary-container" style="margin-top: 2rem; border-top: 1px solid #eee; padding-top: 1.5rem;">
                <h4><i class="fas fa-list-ul"></i> Resumen de Talleres Agendados (ALV)</h4>
                <div id="pre-agenda-summary-table">
                    <!-- ALV Table Rendered Here -->
                </div>
            </div>
        </section>

        <!-- Part 3: Preparación Starter -->
        <section class="pre-section card">
            <div class="section-header">
                <h3><i class="fas fa-rocket"></i> Parte 3: Preparación Starter</h3>
            </div>
            <div class="starter-tools">
                <div class="filter-row">
                    <label>Filtrar por LOB:</label>
                    <select id="starter-lob-filter" class="btn btn-outline" onchange="filterStarterData(this.value)">
                        <option value="">-- Todos --</option>
                        <!-- From master_lobs -->
                    </select>
                </div>
                <div class="table-container" style="margin-top:1rem;">
                    <table class="alv-table">
                        <thead>
                            <tr><th>LOB ID</th><th>SharePoint URL</th><th>Descargas</th><th>Acción</th></tr>
                        </thead>
                        <tbody id="starter-table-body">
                            <!-- From lobs_starter_info -->
                        </tbody>
                    </table>
                </div>
            </div>
        </section>
    </div>
    `;

    renderPreCalendar();
    renderPreAgendaSummary();
    loadWorkshopGroups();
    loadStarterData();
    loadPhaseDocumentsTable('PRE', 'pre-doc-table-container');
}

window.changePreMonth = function (offset) {
    state.preCalendarDate.setMonth(state.preCalendarDate.getMonth() + offset);
    renderPreCalendar();
};

async function renderPreCalendar() {
    const grid = document.getElementById('pre-calendar-grid');
    const rangeSpan = document.getElementById('calendar-date-range');
    if (!grid || !state.selectedProject) return;

    const baseDate = state.preCalendarDate;
    const year = baseDate.getFullYear();
    const month = baseDate.getMonth();

    // Label: Mes Año
    const monthName = baseDate.toLocaleString('es-ES', { month: 'long' });
    rangeSpan.textContent = `${monthName} ${year}`;

    // Header cells
    let html = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map(d => `<div class="calendar-day header-day">${d}</div>`).join('');

    // First/Last day of month
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);

    // Lead-in empty days
    let firstDayIdx = firstDay.getDay();
    let leadingEmpty = firstDayIdx === 0 ? 6 : firstDayIdx - 1;

    for (let i = 0; i < leadingEmpty; i++) {
        html += `<div class="calendar-day padding-day"></div>`;
    }

    // Scheduled Workshops for this project
    let workshops = [];
    if (supabaseClient) {
        const { data } = await supabaseClient
            .from('project_workshops')
            .select('*')
            .eq('project_id', state.selectedProject.id);
        workshops = data || [];
    }

    // Days of the month
    for (let d = 1; d <= lastDay.getDate(); d++) {
        const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        const isToday = new Date().toDateString() === new Date(year, month, d).toDateString();

        const dayWorkshops = workshops.filter(w => w.scheduled_date === dateStr);

        html += `
            <div class="calendar-day ${isToday ? 'today' : ''}" ondragover="event.preventDefault()" ondrop="dropWSGroupToDate(event, '${dateStr}')">
                <span class="day-number">${d}</span>
                <div class="day-content" id="cal-day-${dateStr}">
                    ${dayWorkshops.map(w => `
                        <div class="agenda-item ws-color-${w.color_idx || 0}">
                            <span>${w.group_name || w.group_id}</span>
                            <i class="fas fa-times" onclick="deleteWorkshopFromAgenda(${w.id})"></i>
                        </div>
                    `).join('')}
                </div>
            </div>`;
    }
    grid.innerHTML = html;
}

async function renderPreAgendaSummary() {
    const container = document.getElementById('pre-agenda-summary-table');
    if (!container || !state.selectedProject || !supabaseClient) return;

    // 1. Fetch Scheduled Workshops
    const { data: workshops } = await supabaseClient
        .from('project_workshops')
        .select('*')
        .eq('project_id', state.selectedProject.id)
        .order('scheduled_date');

    if (!workshops || workshops.length === 0) {
        container.innerHTML = '<p style="color:#999; padding:1rem;">No hay talleres agendados todavía.</p>';
        return;
    }

    // 2. Fetch Group-to-BP relations for these workshops
    const { data: items } = await supabaseClient
        .from('workshop_group_items')
        .select('group_record_id, bp_id');

    const { data: groups } = await supabaseClient
        .from('workshop_groups')
        .select('id, group_id, id_lob')
        .eq('project_id', state.selectedProject.id);

    container.innerHTML = `
        <table class="alv-table compact" style="width:100%; margin-top:1rem;">
            <thead>
                <tr>
                    <th style="width:200px">Taller / Grupo</th>
                    <th>Best Practices Asociados</th>
                    <th style="width:120px; text-align:center;">Fecha Agendada</th>
                </tr>
            </thead>
            <tbody>
                ${workshops.map(w => {
        const groupRec = (groups || []).find(g => g.group_id === (w.id_grupo || w.group_id));
        const dbId = groupRec ? groupRec.id : null;
        const groupItems = dbId ? (items || []).filter(it => it.group_record_id === dbId) : [];
        const bpList = groupItems.map(it => `<span class="badge" style="background:#e1f0ff; color:var(--sap-blue); margin-right:4px; font-weight:normal; font-size: 0.7rem;">${it.bp_id}</span>`).join(' ');

        return `
                        <tr>
                            <td style="font-weight:700; color:var(--secondary-color)">
                                ${w.group_name || w.group_id}
                                <br><small style="color:#999; font-weight:normal;">LoB: ${groupRec?.id_lob || '-'}</small>
                            </td>
                            <td>${bpList || '<i style="color:#ccc">Sin BPs asignados</i>'}</td>
                            <td style="text-align:center; font-family:monospace; font-weight:bold;">${w.scheduled_date}</td>
                        </tr>
                    `;
    }).join('')}
            </tbody>
        </table>
    `;
}

// --- PRE MODULE: PART 1 (DOCS) LOGIC ---
function renderExistingPreDocs(category) {
    if (!state.projectDocuments) return '';
    const docs = state.projectDocuments.filter(d => d.category === category && d.project === state.selectedProject?.id);
    return docs.map(doc => `
        <li style="margin-bottom: 8px; padding-bottom: 8px; border-bottom: 1px dashed #eee;">
            <div style="display:flex; flex-direction:column; gap:2px;">
                <a href="${doc.url}" target="_blank" style="font-weight:600; color:var(--sap-blue);"><i class="fas fa-file"></i> ${doc.filename}</a>
                <small style="color:#666;">Realizado: <b>${doc.completion_date}</b> | Adjuntado: ${doc.upload_date}</small>
            </div>
        </li>
    `).join('');
}

function setupPreDragAndDrop() {
    document.querySelectorAll('.pre-drop-zone').forEach(zone => {
        zone.addEventListener('dragover', (e) => { e.preventDefault(); zone.classList.add('dragover'); });
        zone.addEventListener('dragleave', () => { zone.classList.remove('dragover'); });
        zone.addEventListener('drop', (e) => {
            e.preventDefault();
            zone.classList.remove('dragover');
            handlePreFileUpload(zone.getAttribute('data-category'), e.dataTransfer.files);
        });
    });
}

async function handlePreFileUpload(category, files) {
    if (!files || files.length === 0) return;

    // Use SweetAlert to ask for the completion date
    const { value: completionDate } = await Swal.fire({
        title: 'Fecha de Realización',
        html: `Por favor ingresa la fecha de realización para los <b>${files.length}</b> archivo(s) de la categoría <b>${category}</b>.`,
        input: 'date',
        inputValue: new Date().toISOString().split('T')[0],
        showCancelButton: true,
        confirmButtonText: 'Guardar',
        cancelButtonText: 'Cancelar'
    });

    if (!completionDate) return;

    const list = document.getElementById(`file-list-${category.replace(/ /g, '-')}`);
    let uploadedMsg = '';

    if (!state.projectDocuments) state.projectDocuments = [];

    for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const filename = file.name;
        // Simulate SharePoint URL
        const prjCode = state.selectedProject.project_code || state.selectedProject.id || "PRJ-DEFAULT";
        const url = `https://altim.sharepoint.com/sites/Proyectos/${prjCode}/Preparar/${encodeURIComponent(filename)}`;
        const uploadDate = new Date().toISOString().split('T')[0];

        const newDoc = {
            category,
            filename,
            url,
            completion_date: completionDate,
            upload_date: uploadDate,
            project: state.selectedProject.id
        };

        // Save to state to persist during session
        state.projectDocuments.push(newDoc);

        if (list) {
            const li = document.createElement('li');
            li.style.marginBottom = '8px';
            li.style.paddingBottom = '8px';
            li.style.borderBottom = '1px dashed #eee';
            li.innerHTML = `
                <div style="display:flex; flex-direction:column; gap:2px;">
                    <a href="${url}" target="_blank" style="font-weight:600; color:var(--sap-blue);"><i class="fas fa-file"></i> ${filename}</a>
                    <small style="color:#666;">Realizado: <b>${completionDate}</b> | Adjuntado: ${uploadDate}</small>
                </div>
            `;
            list.appendChild(li);
        }
        uploadedMsg += `- ${filename}\n`;
    }

    Swal.fire('¡Éxito!', `Se han registrado ${files.length} documento(s):\n${uploadedMsg}\nLos enlaces y fechas están guardados.`, 'success');
}

// --- PRE MODULE: PART 2 (WORKSHOPS) LOGIC ---
let activeWorkshopGroups = []; // Will be loaded from Supabase

async function loadWorkshopGroups() {
    const list = document.getElementById('workshop-group-list');
    if (!list || !state.selectedProject) return;

    // Load from Supabase
    if (supabaseClient) {
        // 1. Load Groups
        const { data: groups } = await supabaseClient
            .from('workshop_groups')
            .select('*')
            .eq('project_id', state.selectedProject.id)
            .order('created_at');

        // 2. Load Items for these groups
        const { data: items } = await supabaseClient
            .from('workshop_group_items')
            .select('*');

        activeWorkshopGroups = (groups || []).map(g => ({
            db_id: g.id,
            id: g.group_id,
            name: g.group_name,
            lob: g.id_lob, // NEW FIELD
            items: (items || []).filter(it => it.group_record_id === g.id).map(it => ({ id: it.bp_id }))
        }));

        // Load BPs for selection
        const { data: bps } = await supabaseClient.from('master_best_practice').select('*').limit(50);

        list.innerHTML = `
        <div class="bp-selection-area" style="margin-bottom: 1.5rem;">
            <h5>1. Seleccionar BP para agrupar:</h5>
            <div class="table-container" style="max-height: 180px; overflow-y:auto;">
                <table class="alv-table compact">
                    <thead><tr><th>ID BP</th><th>Denominación</th></tr></thead>
                    <tbody>
                        ${(bps || []).map(bp => `
                            <tr draggable="true" ondragstart="handleBPDragStart(event, '${bp.id_bp}', '${bp.denominacion_bp}')">
                                <td>${bp.id_bp}</td><td>${bp.denominacion_bp}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        </div>
        <div class="group-buckets" style="max-height: 500px; overflow-y: auto; padding-right: 5px;">
            <h5>2. Agrupaciones (WS-XXX):</h5>
            <div id="buckets-container">
                ${activeWorkshopGroups.map((g, index) => `
                    <div class="group-bucket ws-border-${index % 6}" ondragover="event.preventDefault()" ondrop="dropBPToBucket(event, ${g.db_id})">
                        <div class="bucket-header">
                            <input type="text" class="group-name-input" value="${g.name || ''}" 
                                   placeholder="${g.id} (Pon nombre...)" 
                                   onchange="window.updateGroupName(${g.db_id}, this.value)">
                            <div style="display:flex; align-items:center; gap:5px;">
                                <span class="badge" style="background:#f0f0f0; color:#666; font-size:0.6rem; border:1px solid #ddd;">${g.lob || 'Sin LoB'}</span>
                                <i class="fas fa-trash-alt" onclick="window.deleteWSGroup(${g.db_id})" style="cursor:pointer; color:#ff4444;"></i>
                            </div>
                        </div>
                        <div class="bucket-items" id="bucket-${g.id}">
                            ${g.items.length ? g.items.map(it => `<span>${it.id}</span>`).join('') : '<small>Arrastra BPs aquí</small>'}
                        </div>
                        <div class="bucket-actions ws-color-${index % 6}" draggable="true" ondragstart="handleGroupDragStart(event, '${g.id}', ${index % 6})">
                            <i class="fas fa-grip-vertical"></i> Mover a Agenda
                        </div>
                    </div>
                `).join('')}
                ${activeWorkshopGroups.length === 0 ? '<p style="padding:1rem; text-align:center; color:#999;">Crea un grupo para empezar</p>' : ''}
            </div>
            <button class="btn btn-outline" style="width:100%; margin-top:10px; position: sticky; bottom: 0; background: white;" onclick="window.createNewGroup()">+ Nuevo Grupo WS</button>
        </div>
        `;
    }
}

window.updateGroupName = async function (dbId, name) {
    if (supabaseClient) {
        await supabaseClient.from('workshop_groups').update({ group_name: name }).eq('id', dbId);
        // Silently update local array too if needed
        const g = activeWorkshopGroups.find(x => x.db_id === dbId);
        if (g) g.name = name;
    }
};

window.handleGroupDragStart = function (e, groupId, colorIdx) {
    e.dataTransfer.setData('group-id', groupId);
    e.dataTransfer.setData('color-idx', colorIdx);
};

window.dropWSGroupToDate = async function (e, dateStr) {
    const groupId = e.dataTransfer.getData('group-id');
    const colorIdx = e.dataTransfer.getData('color-idx');

    if (groupId && state.selectedProject) {
        const group = activeWorkshopGroups.find(g => g.id === groupId);
        const name = group ? (group.name || groupId) : groupId;

        if (supabaseClient) {
            const { error } = await supabaseClient
                .from('project_workshops')
                .insert([{
                    project_id: state.selectedProject.id,
                    group_id: groupId,
                    group_name: name,
                    scheduled_date: dateStr,
                    color_idx: parseInt(colorIdx) || 0
                }]);

            if (error) {
                console.error("Error al agendar taller:", error.message);
                Swal.fire('Error', 'No se pudo agendar el taller en la base de datos.', 'error');
            } else {
                renderPreCalendar();
                renderPreAgendaSummary();
            }
        }
    }
};

window.deleteWorkshopFromAgenda = async function (id) {
    if (!supabaseClient) return;

    const { error } = await supabaseClient
        .from('project_workshops')
        .delete()
        .eq('id', id);

    if (error) {
        console.error("Error al eliminar taller:", error.message);
    } else {
        renderPreCalendar();
        renderPreAgendaSummary();
    }
};

window.handleBPDragStart = function (e, id, name) {
    e.dataTransfer.setData('bp-id', id);
    e.dataTransfer.setData('bp-name', name);
};

window.dropBPToBucket = async function (e, dbId) {
    const bpId = e.dataTransfer.getData('bp-id');
    if (supabaseClient && bpId) {
        await supabaseClient.from('workshop_group_items').insert([{
            group_record_id: dbId,
            bp_id: bpId
        }]);
        loadWorkshopGroups();
        renderPreAgendaSummary();
    }
};

window.createNewGroup = async function () {
    console.log("Iniciando creación de grupo con LoB...");
    if (!supabaseClient || !state.selectedProject) {
        Swal.fire('Atención', 'Selecciona primero un proyecto en el módulo PRJ.', 'warning');
        return;
    }

    // 1. Fetch LOBs for the dropdown
    let lobOptions = '<option value="">(Sin LoB)</option>';
    const { data: lobs } = await supabaseClient.from('master_lobs').select('id_lob');
    if (lobs) {
        lobOptions += lobs.map(l => `<option value="${l.id_lob}">${l.id_lob}</option>`).join('');
    }

    // 2. Ask for Name and LoB
    const { value: formValues } = await Swal.fire({
        title: 'Nuevo Grupo de Trabajo',
        html: `
            <div style="text-align:left">
                <label style="font-weight:700">Nombre del Taller / Grupo</label>
                <input id="swal-group-name" class="swal2-input" placeholder="p.ej. Sesión Finanzas 01">
                <label style="font-weight:700">Línea de Negocio (LoB)</label>
                <select id="swal-group-lob" class="swal2-input" style="width:100%; margin-top:10px;">
                    ${lobOptions}
                </select>
            </div>
        `,
        focusConfirm: false,
        showCancelButton: true,
        confirmButtonText: 'Crear Grupo',
        preConfirm: () => {
            return {
                name: document.getElementById('swal-group-name').value,
                lob: document.getElementById('swal-group-lob').value
            }
        }
    });

    if (formValues) {
        const count = activeWorkshopGroups.length;
        const nextId = `WS-${String(count + 1).padStart(3, '0')}`;

        const { error } = await supabaseClient.from('workshop_groups').insert([{
            project_id: state.selectedProject.id,
            group_id: nextId,
            group_name: formValues.name,
            id_lob: formValues.lob // NEW FIELD
        }]);

        if (error) {
            console.error("Error al crear grupo:", error.message);
            Swal.fire('Error', `No se pudo crear el grupo: ${error.message}\n¿Has añadido la columna 'id_lob' a la tabla?`, 'error');
        } else {
            Toast.fire({ icon: 'success', title: 'Grupo creado con LoB' });
            loadWorkshopGroups();
        }
    }
};

window.deleteWSGroup = async function (dbId) {
    if (supabaseClient) {
        await supabaseClient.from('workshop_groups').delete().eq('id', dbId);
        loadWorkshopGroups();
    }
};

window.toggleGroupsStatus = function () {
    const btn = document.getElementById('activate-groups-btn');
    const isActive = btn.classList.contains('active');
    if (isActive) {
        btn.classList.remove('active');
        btn.textContent = 'Activar Grupos';
        btn.style.background = 'var(--sap-blue)';
    } else {
        btn.classList.add('active');
        btn.textContent = 'Grupos ACTIVADOS';
        btn.style.background = 'var(--sap-green)';
        alert("¡Relación guardada en base de datos!\nLos talleres han sido activados para el proyecto.");
    }
};

// --- PRE MODULE: PART 3 (STARTER) LOGIC ---
async function loadStarterData() {
    const tbody = document.getElementById('starter-table-body');
    const lobs = [
        { id: 'Finance', url: 'https://altim.sp/templates/FI', downloads: 12 },
        { id: 'Sales', url: 'https://altim.sp/templates/SD', downloads: 5 }
    ];
    if (tbody) {
        tbody.innerHTML = lobs.map(l => `
            <tr>
                <td>${l.id}</td>
                <td><a href="${l.url}" target="_blank">${l.url}</a></td>
                <td>${l.downloads}</td>
                <td><button class="btn btn-outline" onclick="simulateDownload('${l.id}')"><i class="fas fa-download"></i></button></td>
            </tr>
        `).join('');
    }
}

window.simulateDownload = function (lob) {
    alert(`Descargando contenido STARTER para ${lob}...\nEl archivo se guardará en tu PC Local.`);
};

async function filterStarterData(lobId) {
    console.log("Filtrando starter por LOB:", lobId);
    // Refresh table with filter
    loadStarterData(lobId);
}

// --- MODULE: USER MANAGEMENT (USU) ---
async function renderUserManagement() {
    elements.moduleContent.innerHTML = `
        ${renderPhaseHeader('Gestión de Usuarios')}
        <div class="card">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.5rem;">
                <h3>Maestro de Usuarios</h3>
                <button class="btn" style="width: auto; padding: 0.5rem 1.5rem;" onclick="openUserModal()">+ Nuevo Usuario</button>
            </div>
            <div id="usu-table-container" class="table-container">
                <p style="padding: 2rem; text-align: center; color: #666;"><i class="fas fa-spinner fa-spin"></i> Cargando usuarios...</p>
            </div>
        </div>
    `;

    if (supabaseClient) {
        try {
            const { data, error } = await supabaseClient.from('users').select('*').limit(500);
            const { data: proyAssign } = await supabaseClient.from('user_project_relation').select('user_id');
            const { data: cliAssign } = await supabaseClient.from('user_client_relation').select('user_id');

            const pCounts = {};
            (proyAssign || []).forEach(a => { pCounts[a.user_id] = (pCounts[a.user_id] || 0) + 1; });

            const cCounts = {};
            (cliAssign || []).forEach(a => { cCounts[a.user_id] = (cCounts[a.user_id] || 0) + 1; });

            if (!error && data) {
                state.users = data.map(u => ({
                    ...u,
                    name: u.first_name || 'Usuario',
                    lastname: u.last_name || '',
                    projectCount: pCounts[u.id] || 0,
                    clientCount: cCounts[u.id] || 0,
                    type: u.user_type || '',
                    address: u.direccion || '',
                    phone: u.telefono || '',
                    image: u.profile_image || ''
                }));
            }
        } catch (err) {
            console.error("Error fetching users from Supabase:", err);
        }
    }

    const users = state.users;
    const container = document.getElementById('usu-table-container');
    if (!container) return;
    container.innerHTML = `
        <table class="alv-table">
            <thead><tr><th>Email</th><th>Nombre</th><th>Clientes</th><th>Proyectos</th><th>Rol</th><th>Tipo</th><th>Acciones</th></tr></thead>
            <tbody>
                ${users.map(u => {
        const isBlocked = u.status === 'blocked';
        const rowStyle = isBlocked ? 'opacity: 0.5; background-color: #f9f9f9;' : '';
        const clientDisplay = u.clientCount > 1 ? `<span class="badge" style="background:#ff9800">${u.clientCount} Cli.</span>` : (u.cliente || '-');
        return `
                        <tr style="${rowStyle}">
                            <td>${u.email}</td>
                            <td>${u.name} ${u.lastname}</td>
                            <td>${clientDisplay}</td>
                            <td><span class="badge" style="background:var(--sap-blue)">${u.projectCount} Asig.</span></td>
                            <td>${u.role}</td>
                            <td>${u.type || '-'}</td>
                            <td>
                                <i class="fas fa-edit" style="cursor:pointer; margin-right:8px; color:#666;" title="Editar" onclick="openUserModal('${u.email}')"></i>
                                <i class="fas fa-key" style="cursor:pointer; margin-right:8px; color:var(--sap-blue);" title="Resetear Clave" onclick="resetUserPassword('${u.email}', '${u.id}')"></i>
                                <i class="fas fa-trash" style="cursor:pointer; color:#ff4444;" title="Eliminar" onclick="deleteUser('${u.email}')"></i>
                            </td>
                        </tr>
                    `;
    }).join('')}
            </tbody>
        </table>
    `;
}

// --- MODULE: CLIENT MANAGEMENT (CLI) ---
async function renderClientManagement() {
    elements.moduleContent.innerHTML = `
        ${renderPhaseHeader('Gestión de Clientes')}
        <div class="card">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.5rem;">
                <h3>Maestro de Clientes</h3>
                <button class="btn" style="width: auto; padding: 0.5rem 1.5rem;" onclick="openClientModal()">+ Nuevo Cliente</button>
            </div>
            <div id="cli-table-container" class="table-container">
                <p style="padding: 2rem; text-align: center; color: #666;"><i class="fas fa-spinner fa-spin"></i> Cargando clientes...</p>
            </div>
        </div>
    `;

    if (supabaseClient) {
        try {
            const { data, error } = await supabaseClient.from('clients').select('*').limit(500);
            if (!error && data) {
                state.clients = data;
            }
        } catch (err) {
            console.error("Error fetching clients from Supabase:", err);
        }
    }

    const clients = state.clients;
    const container = document.getElementById('cli-table-container');
    if (!container) return;
    container.innerHTML = `
        <table class="alv-table">
            <thead><tr><th>Nombre Cliente</th><th>ABREV</th><th>Contacto</th><th>Mail</th><th>TEL</th><th>Acciones</th></tr></thead>
            <tbody>
                ${clients.map(c => `
                    <tr>
                        <td>${c.nombre_cliente || c.name}</td>
                        <td>${c.abrev}</td>
                        <td>${c.contacto || '-'}</td>
                        <td>${c.mail || '-'}</td>
                        <td>${c.tel || '-'}</td>
                        <td>
                            <i class="fas fa-edit" style="cursor:pointer; margin-right:10px;" title="Editar cliente" onclick="openClientModal('${c.abrev}')"></i>
                            <i class="fas fa-trash" style="cursor:pointer; color:#ff4444;" title="Eliminar cliente" onclick="deleteClient('${c.id}')"></i>
                        </td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    `;
}

// --- MODULE: MASTER DATA MANAGEMENT (MAE) ---
function renderMasterDataManagement() {
    const masterTables = [
        'master_roles',
        'master_fases',
        'master_jira_categories',
        'master_project_types',
        'master_best_practice',
        'master_uats',
        'master_questionnaire',
        'master_bpml',
        'master_lobs'
    ];

    elements.moduleContent.innerHTML = `
        ${renderPhaseHeader('Mantenimiento de Maestros (MAE)')}
        <div class="card">
            <div style="display: flex; gap: 1rem; align-items: center; margin-bottom: 2rem; border-bottom: 1px solid #eee; padding-bottom: 1rem;">
                <label style="font-weight: 700; color: #666;">Seleccionar Tabla:</label>
                <select id="mae-table-selector" class="btn btn-outline" style="width: auto; text-align: left;" onchange="loadMasterTable(this.value)">
                    <option value="">-- Elige una tabla --</option>
                    ${masterTables.map(t => `<option value="${t}">${t.replace('master_', '').toUpperCase()}</option>`).join('')}
                </select>
                <button class="btn" style="width: auto; padding: 0.5rem 1.5rem; margin-left: auto;">+ Nuevo Registro</button>
            </div>
            
            <div id="mae-table-view" class="table-container">
                <p style="padding: 2rem; text-align: center; color: #999;">Selecciona una tabla para gestionar los maestros de la base de datos (Estructura Supabase v1.0).</p>
            </div>
        </div>
    `;
}

window.loadMasterTable = function (tableName) {
    const container = document.getElementById('mae-table-view');
    if (!tableName) {
        container.innerHTML = '<p style="padding: 2rem; text-align: center; color: #999;">Selecciona una tabla para gestionar los maestros de la base de datos.</p>';
        return;
    }

    // Table configuration strictly matching db_setup.sql fields
    const tableConfig = {
        'master_roles': {
            headers: ['ID', 'Nombre Rol'],
            fields: ['id', 'role_name']
        },
        'master_fases': {
            headers: ['ID', 'Nombre Fase', 'Inicio', 'Fin', 'Nuevo Inicio', 'Nuevo Fin'],
            fields: ['id', 'fase_name', 'fecha_inicio', 'fecha_fin', 'nueva_fecha_inicio', 'nueva_fecha_fin']
        },
        'master_jira_categories': {
            headers: ['ID', 'Categoría Jira'],
            fields: ['id', 'category_name']
        },
        'master_project_types': {
            headers: ['ID', 'Tipo de Proyecto'],
            fields: ['id', 'type_name']
        },
        'master_best_practice': {
            headers: ['LOB', 'Denominación BP', 'ID BP'],
            fields: ['id_lob', 'denominacion_bp', 'id_bp']
        },
        'master_uats': {
            headers: ['LOB', 'ID CasoP', 'ID BP', 'Proceso', 'Escenario', 'Actividades', 'Precond.', 'Detalles', 'Prueba', 'R.Esp.', 'RACI', 'Rol Resp.', 'Prueba Tipo'],
            fields: ['id_lob', 'id_casop', 'id_bp', 'proceso_scope_item', 'escenario', 'actividades_proceso', 'precondiciones', 'pasos_detallados', 'datos_prueba', 'resultado_esperado', 'raci', 'rol_perfil_responsable', 'tipo_prueba']
        },
        'master_questionnaire': {
            headers: ['LOB', 'Relevant?', 'Scope Ref', 'SAP ID', 'Area', 'Question', 'Level', 'Solution'],
            fields: ['lob_id', 'project_relevant', 'scope_ref', 'sap_id', 'area', 'question', 'level', 'solution']
        },
        'master_bpml': {
            headers: ['BPML_ID', 'ID E2E', 'Negocio', 'Proc L3', 'SAP BP Name', 'Priority', 'Sprint', 'Org structure', 'Integrations'],
            fields: ['bpml_id', 'id_e2e', 'negocio', 'nombre_proceso_l3', 'nombre_scope_item_sap_best_practice', 'priority', 'sprint', 'estructura_organizativa_objetivo', 'integraciones_estandar']
        },
        'master_lobs': {
            headers: ['ID LOB', 'Idioma'],
            fields: ['id_lob', 'id_idioma']
        }
    };

    const config = tableConfig[tableName] || { headers: ['ID', 'Valor'], fields: ['id', 'val'] };

    // Try to fetch from Supabase if connected
    if (supabaseClient) {
        container.innerHTML = `<p style="padding: 2rem; text-align: center; color: #666;"><i class="fas fa-spinner fa-spin"></i> Cargando datos desde Supabase...</p>`;

        supabaseClient
            .from(tableName)
            .select('*')
            .limit(500)
            .then(({ data, error }) => {
                if (error) {
                    console.error("Error fetching from Supabase:", error);
                    renderTable(container, config, []);
                } else {
                    renderTable(container, config, data);
                }
            });
    } else {
        // Use Mock Data
        const robustMockData = {
            'master_roles': [
                { id: 1, role_name: 'Administrador' },
                { id: 2, role_name: 'consultor' }
            ],
            'master_fases': [
                { id: 1, fase_name: 'Discover', fecha_inicio: '2026-01-01', fecha_fin: '2026-02-01', nueva_fecha_inicio: '-', nueva_fecha_fin: '-' }
            ],
            'master_best_practice': [
                { id_lob: 'Finance', denominacion_bp: 'General Ledger Accounting', id_bp: '1GA' }
            ],
            'master_lobs': [
                { id_lob: 'Finance', id_idioma: 'ES' },
                { id_lob: 'Sales', id_idioma: 'ES' }
            ],
            'master_uats': [
                { id_lob: 'Finance', id_casop: 'TC-001', id_bp: '1GA', proceso_scope_item: 'Accounting', escenario: 'Testing GL', actividades_proceso: 'Posting entry', raci: 'R' }
            ],
            'master_questionnaire': [
                { lob_id: 'Finance', project_relevant: 'Yes', sap_id: '1GA', area: 'Accounting', question: 'How do you post journals?', level: 'L1' }
            ],
            'master_bpml': [
                { bpml_id: 'BP-001', id_e2e: 'E2E-FIN', negocio: 'Finance', nombre_proceso_l3: 'Asset Mgmt', sprint: '1', priority: 'High' }
            ]
        };
        const data = (robustMockData[tableName] || []).slice(0, 10);
        renderTable(container, config, data);
    }
};

function renderTable(container, config, data) {
    container.innerHTML = `
        <table class="alv-table">
            <thead>
                <tr>
                    ${config.headers.map(h => `<th>${h}</th>`).join('')}
                    <th>Acciones</th>
                </tr>
            </thead>
            <tbody>
                ${data.map(item => `
                    <tr>
                        ${config.fields.map(f => `<td>${item[f] || '-'}</td>`).join('')}
                        <td>
                            <i class="fas fa-edit" style="cursor:pointer; margin-right:10px;"></i>
                            <i class="fas fa-trash" style="cursor:pointer; color:#ff4444;"></i>
                        </td>
                    </tr>
                `).join('')}
                ${data.length === 0 ? `<tr><td colspan="${config.headers.length + 1}" style="text-align:center">No hay datos en esta tabla maestra</td></tr>` : ''}
            </tbody>
        </table>
    `;
}


// --- NEW ALV MODALS LOGIC ---
const userModal = document.getElementById("user-modal");
const profileModal = document.getElementById("profile-modal");
const configModal = document.getElementById("config-modal");
const clientModal = document.getElementById("client-modal");

// Binding Header Buttons
const profileBtnHeader = document.getElementById("profile-btn");
// profileBtnHeader.addEventListener("click", openProfileModal); // Removed duplicate

const configBtn = document.getElementById("config-btn");
if (configBtn) configBtn.addEventListener("click", openConfigModal);

// Close on outside click
window.addEventListener("click", (e) => {
    if (e.target === userModal) closeUserModal();
    if (e.target === configModal) closeConfigModal();
    if (e.target === clientModal) closeClientModal();
});



// Config Logic
function openConfigModal() {
    configModal.classList.add("active");
}

function closeConfigModal() {
    configModal.classList.remove("active");
}

window.updateRoleOptions = function (type) {
    const roleSelect = document.getElementById("user-role");
    const rolesAltim = [
        { val: 'Administrador', lab: 'Administrador' },
        { val: 'consultor', lab: 'Consultor' },
        { val: 'jefe de proyecto', lab: 'Jefe de Proyecto' },
        { val: 'Desarrollador', lab: 'Desarrollador' },
        { val: 'Management', lab: 'Management' }
    ];
    const rolesCliente = [
        { val: 'Cliente', lab: 'Cliente Standard' },
        { val: 'Cliente_ADM', lab: 'Cliente Administrador' }
    ];

    const currentRoles = (type === 'Altim') ? rolesAltim : rolesCliente;
    roleSelect.innerHTML = currentRoles.map(r => `<option value="${r.val}">${r.lab}</option>`).join('');
};

// User CRUD Logic
window.openUserModal = async function (email = null) {
    const form = document.getElementById("user-form");
    const title = document.getElementById("user-modal-title");
    const typeSelect = document.getElementById("user-type");
    const roleSelect = document.getElementById("user-role");
    const clienteSelect = document.getElementById("user-cliente");
    const singleGroup = document.getElementById("user-cliente-single-group");
    const multiGroup = document.getElementById("user-clients-multi-group");

    form.reset();

    // 1. Ensure clients are loaded from Supabase
    if (supabaseClient) {
        const { data: clientsData } = await supabaseClient.from('clients').select('*').order('nombre_cliente');
        if (clientsData && clientsData.length > 0) state.clients = clientsData;
    }

    // 2. Populate client dropdown (for single mode)
    clienteSelect.innerHTML = '<option value="">-- Seleccionar Cliente --</option>' + (state.clients || []).map(c => `<option value="${c.nombre_cliente || c.name}">${c.nombre_cliente || c.name}</option>`).join('');

    // State for the modal
    let allProjects = [];
    let userAssignProy = [];
    let userAssignCli = [];
    let userData = null;

    if (supabaseClient) {
        const { data } = await supabaseClient.from('cliente_proy').select('id, descripcion_prj, client_id, clients(nombre_cliente)');
        allProjects = data || [];
    }

    if (email && typeof email === 'string') {
        title.textContent = "Editar Usuario";
        userData = state.users.find(u => u.email === email);
        if (userData && userData.id) {
            if (supabaseClient) {
                const { data: proy } = await supabaseClient.from('user_project_relation').select('project_id').eq('user_id', userData.id);
                userAssignProy = (proy || []).map(r => r.project_id);
                const { data: cli } = await supabaseClient.from('user_client_relation').select('client_id').eq('user_id', userData.id);
                userAssignCli = (cli || []).map(r => r.client_id);
            }
        }
    }

    window._currentModalProjectIds = new Set(userAssignProy);
    window._currentModalClientIds = new Set(userAssignCli);

    // 3. Selection Popup Logic
    window.openSelectionPopup = async function (type) {
        let items = [];
        let selectedSet = (type === 'clients') ? window._currentModalClientIds : window._currentModalProjectIds;
        let popupTitle = (type === 'clients') ? 'Seleccionar Clientes' : 'Seleccionar Proyectos';

        if (type === 'clients') {
            items = state.clients.map(c => ({ id: c.id, name: c.nombre_cliente || c.name }));
        } else {
            const userType = typeSelect.value;
            if (userType === 'Cliente') {
                const selName = clienteSelect.value;
                items = allProjects.filter(p => (p.clients?.nombre_cliente || 'Otros') === selName)
                    .map(p => ({ id: p.id, name: p.descripcion_prj, client: p.clients?.nombre_cliente }));
            } else {
                if (window._currentModalClientIds.size > 0) {
                    items = allProjects.filter(p => window._currentModalClientIds.has(p.client_id))
                        .map(p => ({ id: p.id, name: p.descripcion_prj, client: p.clients?.nombre_cliente }));
                } else {
                    items = allProjects.map(p => ({ id: p.id, name: p.descripcion_prj, client: p.clients?.nombre_cliente }));
                }
            }
        }

        if (items.length === 0) {
            Swal.fire('Atención', 'No hay elementos disponibles para seleccionar.', 'info');
            return;
        }

        window._tempSelection = new Set(selectedSet);

        const html = `
            <input type="text" id="swal-select-search" class="swal2-input" style="margin-top:0" placeholder="Buscar..." onkeyup="window.filterSelectionList(this.value)">
            <div id="swal-select-list" class="checkbox-group-container" style="max-height: 250px; text-align: left; margin-top: 1rem; overflow-y:auto; border:1px solid #eee; padding:5px;">
                ${items.map(item => `
                    <div class="checkbox-item selection-item" data-name="${item.name.toLowerCase()}">
                        <input type="checkbox" value="${item.id}" ${selectedSet.has(item.id) ? 'checked' : ''} 
                               onchange="this.checked ? window._tempSelection.add(parseInt(this.value)) : window._tempSelection.delete(parseInt(this.value))">
                        <span style="font-size:0.85rem; margin-left:8px;">${item.name} ${item.client ? `<br><small style="color:#999; margin-left:0">${item.client}</small>` : ''}</span>
                    </div>
                `).join('')}
            </div>
        `;

        const result = await Swal.fire({
            title: popupTitle,
            html: html,
            width: '450px',
            showCancelButton: true,
            confirmButtonText: 'Confirmar',
            cancelButtonText: 'Cancelar',
            preConfirm: () => Array.from(window._tempSelection)
        });

        if (result.isConfirmed) {
            if (type === 'clients') {
                window._currentModalClientIds = new Set(result.value);
                // Also remove projects that no longer belong to selected clients
                const activeClientIds = window._currentModalClientIds;
                if (activeClientIds.size > 0) {
                    const validProjectIds = new Set(allProjects.filter(p => activeClientIds.has(p.client_id)).map(p => p.id));
                    window._currentModalProjectIds = new Set([...window._currentModalProjectIds].filter(id => validProjectIds.has(id)));
                }
                window.renderClientCheckboxes();
                window.renderProjectCheckboxes();
            } else {
                window._currentModalProjectIds = new Set(result.value);
                window.renderProjectCheckboxes();
            }
        }
    };

    window.filterSelectionList = function (query) {
        const q = query.toLowerCase();
        document.querySelectorAll('.selection-item').forEach(item => {
            const name = item.getAttribute('data-name');
            item.style.display = name.includes(q) ? 'flex' : 'none';
        });
    };

    // 3. Render Sync Helpers
    window.renderClientCheckboxes = function () {
        const summary = document.getElementById("user-clients-summary");
        const badge = document.getElementById("client-count-badge");
        if (!summary || !badge) return;

        const selected = (state.clients || []).filter(c => window._currentModalClientIds.has(c.id));
        const count = selected.length;

        badge.textContent = count;
        badge.style.display = count > 0 ? 'inline-block' : 'none';
        summary.textContent = count > 0 ? selected.map(c => c.nombre_cliente || c.name).join(', ') : 'Ninguno seleccionado';
    };

    window.renderProjectCheckboxes = function () {
        const summary = document.getElementById("user-projects-summary");
        const badge = document.getElementById("project-count-badge");
        if (!summary || !badge) return;

        const selected = allProjects.filter(p => window._currentModalProjectIds.has(p.id));
        const count = selected.length;

        badge.textContent = count;
        badge.style.display = count > 0 ? 'inline-block' : 'none';
        summary.textContent = count > 0 ? selected.map(p => p.descripcion_prj).join(', ') : 'Ninguno seleccionado';
    };

    window.toggleProjectSection = function () {
        const role = roleSelect.value;
        const type = typeSelect.value;
        const isFullAccess = ['Administrador', 'Management'].includes(role);
        const proyGroup = document.getElementById('user-projects-group');

        if (isFullAccess) {
            if (proyGroup) proyGroup.style.display = 'none';
            singleGroup.style.display = 'none';
            multiGroup.style.display = 'none';
            showAdminNotice(true);
        } else {
            showAdminNotice(false);
            if (proyGroup) proyGroup.style.display = 'block';
            if (type === 'Cliente') {
                singleGroup.style.display = 'block';
                multiGroup.style.display = 'none';
            } else {
                singleGroup.style.display = 'none';
                multiGroup.style.display = 'block';
                window.renderClientCheckboxes();
            }
            window.renderProjectCheckboxes();
        }
    };

    function showAdminNotice(show) {
        let notice = document.getElementById('admin-access-notice');
        if (show) {
            if (!notice) {
                notice = document.createElement('p');
                notice.id = 'admin-access-notice';
                notice.style = 'font-size:0.85rem; color:var(--sap-blue); font-weight:700; background:#e1f5fe; padding:0.75rem; border-radius:4px;';
                notice.innerHTML = '<i class="fas fa-shield-alt"></i> Acceso Total: Autorizado por Rol.';
                singleGroup.parentNode.insertBefore(notice, singleGroup);
            }
            notice.style.display = 'block';
        } else if (notice) {
            notice.style.display = 'none';
        }
    }

    // 4. Listeners
    typeSelect.onchange = () => {
        window.updateRoleOptions(typeSelect.value);
        window.toggleProjectSection();
    };
    roleSelect.onchange = window.toggleProjectSection;
    clienteSelect.onchange = window.renderProjectCheckboxes;

    // 5. Initial Data Fill
    if (userData) {
        document.getElementById("user-email").value = userData.email;
        document.getElementById("user-password").value = userData.password || "";
        document.getElementById("user-original-email").value = userData.email;
        document.getElementById("user-name").value = userData.name;
        document.getElementById("user-lastname").value = userData.lastname || "";

        typeSelect.value = userData.type || userData.user_type || 'Altim';
        window.updateRoleOptions(typeSelect.value);
        roleSelect.value = userData.role;

        clienteSelect.value = userData.cliente || "";
        document.getElementById("user-address").value = userData.address || "";
        document.getElementById("user-phone").value = userData.phone || "";
        document.getElementById("user-image").value = userData.image || "";
    } else {
        title.textContent = "Nuevo Usuario";
        document.getElementById("user-original-email").value = "";
        typeSelect.value = 'Altim';
        window.updateRoleOptions('Altim');
    }

    window.toggleProjectSection();
    userModal.classList.add("active");
};

window.closeUserModal = function () {
    userModal.classList.remove("active");
};

window.deleteUser = async function (email) {
    if (confirm("¿Estás seguro de que deseas eliminar este usuario?")) {
        if (supabaseClient) {
            const { error } = await supabaseClient.from('users').delete().eq('email', email);
            if (error) {
                console.error("Error deleting user:", error);
                alert("Error al eliminar el usuario de la base de datos.");
                return;
            }
        }
        state.users = state.users.filter(u => u.email !== email);
        renderUserManagement();
    }
};

window.resetUserPassword = async function (email, userId) {
    const { value: newPassword } = await Swal.fire({
        title: 'Resetear Contraseña',
        html: `Introduce la nueva contraseña para <b>${email}</b>:`,
        input: 'password',
        inputPlaceholder: 'Nueva contraseña',
        showCancelButton: true,
        confirmButtonText: 'Guardar',
        cancelButtonText: 'Cancelar',
        inputValidator: (value) => {
            if (!value) return '¡Necesitas introducir una contraseña!';
            if (value.length < 6) return 'La contraseña debe tener al menos 6 caracteres.';
        }
    });

    if (newPassword) {
        if (supabaseClient && userId) {
            const { error } = await supabaseClient
                .from('users')
                .update({ password: newPassword })
                .eq('id', userId);

            if (error) {
                console.error("Error resetting password:", error);
                alert("Error al intentar cambiar la contraseña en la base de datos.");
                return;
            }
        }

        // Update local state
        const idx = state.users.findIndex(u => u.email === email);
        if (idx > -1) state.users[idx].password = newPassword;

        Swal.fire('¡Éxito!', 'La contraseña ha sido actualizada.', 'success');
    }
};

window.toggleUserBlock = async function (email, userId, currentStatus) {
    const isBlocked = currentStatus === 'blocked';
    const newStatus = isBlocked ? 'active' : 'blocked';
    const actionText = isBlocked ? 'desbloquear' : 'bloquear';

    if (confirm(`¿Estás seguro de que deseas ${actionText} a este usuario?`)) {
        if (supabaseClient && userId) {
            const { error } = await supabaseClient
                .from('users')
                .update({ status: newStatus })
                .eq('id', userId);

            if (error) {
                console.error(`Error toggling block status to ${newStatus}:`, error);
                alert(`Error al intentar ${actionText} al usuario en la base de datos.`);
                return;
            }
        }

        // Update local state
        const idx = state.users.findIndex(u => u.email === email);
        if (idx > -1) state.users[idx].status = newStatus;

        renderUserManagement();
    }
};

const userForm = document.getElementById("user-form");
if (userForm) {
    userForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const role = document.getElementById("user-role").value;
        const userType = document.getElementById("user-type").value;
        const originalEmail = document.getElementById("user-original-email").value;

        const selectedClientIds = Array.from(window._currentModalClientIds || []);
        const selectedProjectIds = Array.from(window._currentModalProjectIds || []);

        // Validation Rule 1: Cliente is mandatory for Cliente roles
        const singleClienteValue = document.getElementById("user-cliente").value;
        if (userType === 'Cliente' && !singleClienteValue) {
            alert("Los usuarios tipo 'Cliente' requieren seleccionar obligatoriamente una Empresa.");
            return;
        }

        const dbUser = {
            email: document.getElementById("user-email").value,
            password: document.getElementById("user-password").value,
            first_name: document.getElementById("user-name").value,
            last_name: document.getElementById("user-lastname").value,
            cliente: userType === 'Cliente' ? singleClienteValue : (selectedClientIds.length > 1 ? 'Múltiple' : (selectedClientIds.length === 1 ? state.clients.find(c => c.id === selectedClientIds[0])?.nombre_cliente : '-')),
            direccion: document.getElementById("user-address").value,
            telefono: document.getElementById("user-phone").value,
            role: role,
            user_type: userType,
            profile_image: document.getElementById("user-image").value,
            status: 'active'
        };

        // Async save to Supabase
        (async () => {
            let userId = null;

            if (originalEmail) {
                // Update existing
                if (supabaseClient) {
                    const { data, error } = await supabaseClient.from('users').update(dbUser).eq('email', originalEmail).select('id').single();
                    if (error) {
                        alert("Error actualizando usuario: " + error.message);
                        return;
                    }
                    userId = data.id;
                }
            } else {
                // Create New
                if (supabaseClient) {
                    const { data, error } = await supabaseClient.from('users').insert([dbUser]).select('id').single();
                    if (error) {
                        alert("Error creando usuario: " + error.message);
                        return;
                    }
                    userId = data.id;
                }
            }

            if (userId && supabaseClient) {
                // 1. Sync Project Relations
                await supabaseClient.from('user_project_relation').delete().eq('user_id', userId);
                if (selectedProjectIds.length > 0) {
                    const proyRelations = selectedProjectIds.map(pid => ({ user_id: userId, project_id: pid }));
                    await supabaseClient.from('user_project_relation').insert(proyRelations);
                }

                // 2. Sync Client Relations
                await supabaseClient.from('user_client_relation').delete().eq('user_id', userId);
                if (userType === 'Altim' && selectedClientIds.length > 0) {
                    const cliRelations = selectedClientIds.map(cid => ({ user_id: userId, client_id: cid }));
                    await supabaseClient.from('user_client_relation').insert(cliRelations);
                } else if (userType === 'Cliente') {
                    // For Cliente users, we can also link the single client in the junction table for consistency
                    const clientObj = (state.clients || []).find(c => c.nombre_cliente === singleClienteValue);
                    if (clientObj) {
                        await supabaseClient.from('user_client_relation').insert([{ user_id: userId, client_id: clientObj.id }]);
                    }
                }
            }

            // Reload all users to stay synced
            if (supabaseClient) {
                const { data: updatedUsers } = await supabaseClient.from('users').select('*');
                if (updatedUsers) {
                    state.users = updatedUsers.map(u => ({
                        ...u,
                        name: u.first_name || 'Usuario',
                        lastname: u.last_name || '',
                        type: u.user_type || '',
                        project: '-', // Local placeholder since projects are now multi
                        address: u.direccion || '',
                        phone: u.telefono || '',
                        image: u.profile_image || ''
                    }));
                }
            }

            closeUserModal();
            renderUserManagement();
        })();
    });
}

// Client CRUD Logic
window.openClientModal = function (abrev = null) {
    const form = document.getElementById("client-form");
    const title = document.getElementById("client-modal-title");
    form.reset();

    if (abrev && typeof abrev === 'string') {
        title.textContent = "Editar Cliente";
        const client = state.clients.find(c => c.abrev === abrev);
        if (client) {
            document.getElementById("client-original-id").value = client.id || "";
            document.getElementById("client-name").value = client.nombre_cliente || client.name || "";
            document.getElementById("client-abrev").value = client.abrev || "";
            document.getElementById("client-contact").value = client.contacto || "";
            document.getElementById("client-mail").value = client.mail || "";
            document.getElementById("client-tel").value = client.tel || "";
        }
    } else {
        title.textContent = "Nuevo Cliente";
        document.getElementById("client-original-id").value = "";
    }

    clientModal.classList.add("active");
};

window.closeClientModal = function () {
    clientModal.classList.remove("active");
};

window.deleteClient = async function (id) {
    if (confirm("¿Estás seguro de que deseas eliminar este cliente?")) {
        if (supabaseClient && id) {
            const { error } = await supabaseClient.from('clients').delete().eq('id', id);
            if (error) {
                console.error("Error deleting client:", error);
                alert("Error al eliminar el cliente.");
                return;
            }
        }
        state.clients = state.clients.filter(c => c.id != id);
        renderClientManagement();
    }
};

const clientForm = document.getElementById("client-form");
if (clientForm) {
    clientForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const id = document.getElementById("client-original-id").value;
        const newClient = {
            nombre_cliente: document.getElementById("client-name").value,
            abrev: document.getElementById("client-abrev").value,
            contacto: document.getElementById("client-contact").value,
            mail: document.getElementById("client-mail").value,
            tel: document.getElementById("client-tel").value
        };

        if (supabaseClient) {
            if (id) {
                // Edit
                const { error } = await supabaseClient.from('clients').update(newClient).eq('id', id);
                if (!error) {
                    const idx = state.clients.findIndex(c => c.id == id);
                    if (idx > -1) state.clients[idx] = { ...state.clients[idx], ...newClient };
                } else {
                    console.error("Error updating client:", error);
                    alert("Error al actualizar el cliente.");
                    return;
                }
            } else {
                // Create
                const { data, error } = await supabaseClient.from('clients').insert([newClient]).select();
                if (!error && data) {
                    state.clients.push(data[0]);
                } else {
                    console.error("Error creating client:", error);
                    alert("Error al crear el cliente.");
                    return;
                }
            }
        } else {
            // Local fallback
            if (id) {
                const idx = state.clients.findIndex(c => c.id == id);
                if (idx > -1) state.clients[idx] = { ...state.clients[idx], ...newClient };
            } else {
                newClient.id = Math.random();
                state.clients.push(newClient);
            }
        }

        closeClientModal();
        renderClientManagement();
    });
}

// Image upload handler
document.addEventListener('change', (e) => {
    if (e.target && e.target.id === 'user-image-file') {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (event) => {
                const base64 = event.target.result;
                document.getElementById('user-image').value = base64;
                document.getElementById('user-image-preview').src = base64;
            };
            reader.readAsDataURL(file);
        }
    }
});

// Initialize the application
document.addEventListener('DOMContentLoaded', init);

// --- MODULE: PROJECT DOCUMENTATION (DOC) ---
async function renderProjectDocumentation() {
    elements.moduleContent.innerHTML = '<div style="padding: 2rem; text-align: center;"><i class="fas fa-spinner fa-spin"></i> Cargando documentación de proyectos...</div>';

    // Refresh clients and projects to ensure filters are accurate
    if (supabaseClient) {
        try {
            const { data: clientsData } = await supabaseClient.from('clients').select('*');
            if (clientsData) state.clients = clientsData;

            const { data: projectsData } = await supabaseClient.from('projects').select('*');
            if (projectsData) state.projects = projectsData;
        } catch (e) {
            console.error("Error fetching filters data for DOC module", e);
        }
    }

    let uniqueTypes = [];
    if (supabaseClient) {
        const { data: typeData } = await supabaseClient.from('documentos').select('tipo_documento');
        if (typeData) uniqueTypes = [...new Set(typeData.map(d => d.tipo_documento))];
    }

    elements.moduleContent.innerHTML = `
        <div class="phase-header-wrapper">
            <div class="phase-context-header">
                <div class="context-item" style="margin-left:auto; text-align:right;">
                    <span class="label">MÓDULO</span>
                    <span class="value" style="color:var(--sap-blue)">DOCUMENTACIÓN DE PROYECTOS (DOC)</span>
                </div>
            </div>
        </div>
        <div class="card">
            <div style="display: flex; gap: 1rem; margin-bottom: 2rem; align-items: flex-end; flex-wrap: wrap;">
                <div class="form-group" style="margin-bottom:0; flex: 1; min-width: 150px;">
                    <label>Cliente</label>
                    <select id="doc-filter-client" class="swal2-input" style="height:40px; margin:0;" onchange="filterProjectDocumentation()">
                        <option value="">Todos</option>
                        ${(state.clients || []).map(c => `<option value="${c.nombre_cliente || c.name}">${c.nombre_cliente || c.name}</option>`).join('')}
                    </select>
                </div>
                <div class="form-group" style="margin-bottom:0; flex: 1; min-width: 150px;">
                    <label>Proyecto</label>
                    <select id="doc-filter-project" class="swal2-input" style="height:40px; margin:0;" onchange="filterProjectDocumentation()">
                        <option value="">Todos</option>
                        ${(state.projects || []).map(p => `<option value="${p.id_proyecto || p.name}">${p.id_proyecto || p.name}</option>`).join('')}
                    </select>
                </div>
                <div class="form-group" style="margin-bottom:0; flex: 1; min-width: 150px;">
                    <label>Tipo Documento</label>
                    <select id="doc-filter-type" class="swal2-input" style="height:40px; margin:0;" onchange="filterProjectDocumentation()">
                        <option value="">Todos</option>
                        ${uniqueTypes.map(t => `<option value="${t}">${t}</option>`).join('')}
                    </select>
                </div>
                <button class="btn btn-outline" style="height:40px;" onclick="document.getElementById('doc-filter-client').value='';document.getElementById('doc-filter-project').value='';document.getElementById('doc-filter-type').value='';filterProjectDocumentation();">Limpiar Filtros</button>
            </div>
            
            <div class="table-container" style="overflow-x:auto;">
                <table class="alv-table" style="width:100%;">
                    <thead>
                        <tr>
                            <th>Cliente</th>
                            <th>Proyecto</th>
                            <th>Fase</th>
                            <th>Tipo de Documento</th>
                            <th>URL SharePoint</th>
                            <th>Fecha</th>
                        </tr>
                    </thead>
                    <tbody id="doc-table-body">
                        <!-- Populated dynamically -->
                    </tbody>
                </table>
            </div>
        </div>
    `;

    filterProjectDocumentation();
}

// --- NEW DOCUMENT MANAGEMENT SYSTEM (URL-BASED) ---

async function renderGESModule() {
    const allowed = ['Administrador', 'Management', 'jefe de proyecto'];
    if (!allowed.includes(state.currentUser.role)) {
        elements.moduleContent.innerHTML = '<div class="card"><h3>Acceso Restringido</h3><p>Solo personal de gestión tiene acceso a este módulo.</p></div>';
        return;
    }
    if (!state.selectedProject) {
        elements.moduleContent.innerHTML = '<div class="card"><h3>Atención</h3><p>Por favor, selecciona primero un proyecto desde el módulo PRJ.</p></div>';
        return;
    }

    const types = PHASE_DOC_TYPES.GES;
    const counts = await getDocCountsByPhase('GES');

    elements.moduleContent.innerHTML = `
        ${renderPhaseHeader('Gestión de Proyecto (GES)')}
        <div class="card">
            <p class="auth-subtitle">Gestión de comités, actas y documentación de seguimiento.</p>
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 1rem; margin-top: 1rem;">
                ${types.map(type => `
                    <button class="btn btn-outline btn-doc-type" onclick="openDocumentModal('GES', '${type}')">
                        ${counts[type] ? `<div class="doc-count-badge">${counts[type]}</div>` : ''}
                        <i class="fas fa-briefcase" style="font-size: 1.5rem; color: var(--sap-blue)"></i>
                        <span style="font-size: 0.9rem; text-align:center">${type}</span>
                    </button>
                `).join('')}
            </div>
            <div style="margin-top: 3rem;">
                <h4><i class="fas fa-list"></i> Historial de Gestión del Proyecto</h4>
                <div id="ges-doc-table-container"></div>
            </div>
        </div>
    `;
    loadPhaseDocumentsTable('GES', 'ges-doc-table-container');
}

// --- MODULE: TASK MANAGEMENT (TAR) ---
const KANBAN_STATES = ['OPEN', 'TO DO', 'DOING', 'ON-HOLD', 'TESTING', 'DONE', 'CLOSED'];
const PROJECT_PHASES_LIST = ['Discover', 'Preparar', 'Explorar', 'Realizar', 'Desplegar', 'Ejecutar'];

window.renderTaskManagement = async function () {
    if (!state.selectedProject) {
        elements.moduleContent.innerHTML = '<div class="card"><h3>Atención</h3><p>Por favor, selecciona primero un proyecto desde el módulo PRJ.</p></div>';
        return;
    }

    elements.moduleContent.innerHTML = `
        ${renderPhaseHeader('Gestión de Tareas (TAR)')}
        <div class="card">
            <div class="kanban-controls">
                <div style="flex-grow:1; display:flex; align-items:center; gap:10px">
                    <label style="font-weight:700">Filtrar por Fase:</label>
                    <select id="kanban-phase-filter" class="swal2-input" style="width:auto; margin:0; height:38px; font-size:0.9rem" onchange="state.kanbanFilter=this.value; window.loadTasks()">
                        <option value="All" ${state.kanbanFilter === 'All' ? 'selected' : ''}>-- Todas las Fases --</option>
                        ${PROJECT_PHASES_LIST.map(p => `<option value="${p}" ${state.kanbanFilter === p ? 'selected' : ''}>${p}</option>`).join('')}
                    </select>
                </div>
                <button class="btn" style="width:auto; padding: 0.5rem 1.5rem;" onclick="openTaskModal()">
                    <i class="fas fa-plus"></i> Nueva Tarea
                </button>
            </div>
            
            <div class="kanban-container">
                ${KANBAN_STATES.map(status => {
        const safeId = status.trim().toUpperCase().replace(/\s/g, '');
        return `
                    <div class="kanban-column" data-status="${status}" ondragover="allowDrop(event)" ondrop="dropTask(event)" ondragenter="dragEnter(event)" ondragleave="dragLeave(event)">
                        <div class="column-header">${status}</div>
                        <div class="task-list" id="list-${safeId}">
                            <!-- Tasks will be rendered here -->
                        </div>
                    </div>`;
    }).join('')}
            </div>

            <div class="task-alv-container">
                <h3 style="margin-bottom:1.2rem; color: var(--sap-blue);"><i class="fas fa-list"></i> Resumen de TAREAS (ALV)</h3>
                <div id="task-alv-content"></div>
            </div>
        </div>
    `;

    window.loadTasks();
    console.log("renderTaskManagement - UI rendered, loadTasks triggered");
}

window.loadTasks = async function () {
    if (!supabaseClient || !state.selectedProject) {
        console.error("loadTasks - Missing Supabase or Project context");
        return;
    }

    const projId = parseInt(state.selectedProject.id);
    console.log("loadTasks - Fetching for Project ID:", projId);

    // Try fetching with filter
    let { data: allTasks, error } = await supabaseClient
        .from('tasks')
        .select('*')
        .eq('project_id', projId);

    if (error) {
        console.error("Error loading tasks from Supabase:", error);
        if (window.Swal) Swal.fire('Error al cargar tareas', error.message, 'error');
        allTasks = [];
    }

    // Add a visual indicator for debugging
    const controls = document.querySelector('.kanban-controls');
    if (controls) {
        let ts = controls.querySelector('#kanban-ref-ts');
        if (!ts) {
            ts = document.createElement('small');
            ts.id = 'kanban-ref-ts';
            ts.style.color = '#ccc';
            ts.style.marginLeft = '10px';
            controls.appendChild(ts);
        }
        ts.textContent = `Actualizado: ${new Date().toLocaleTimeString()}`;
    }

    console.log("loadTasks - Tasks found:", allTasks?.length);

    if (!allTasks || allTasks.length === 0) {
        console.warn("No tasks found for project:", projId);
    }

    const filterEl = document.getElementById('kanban-phase-filter');
    const phaseFilter = state.kanbanFilter || 'All';
    const boardTasks = (allTasks || []).filter(t => phaseFilter === 'All' || t.phase === phaseFilter);

    if (error) {
        console.error("Error loading tasks:", error);
        return;
    }

    // Clear lists BEFORE rendering cards
    const lists = document.querySelectorAll('.task-list');
    lists.forEach(list => list.innerHTML = '');

    if (boardTasks && boardTasks.length > 0) {
        boardTasks.forEach(task => {
            if (!task.status) return;
            const safeId = task.status.trim().toUpperCase().replace(/\s/g, '');
            const listId = `list-${safeId}`;
            const list = document.getElementById(listId);

            if (list) {
                const card = document.createElement('div');
                card.className = `kanban-card`;
                card.style.borderLeftColor = task.color || '#3498db';
                card.draggable = true;
                card.id = `task-${task.id}`;
                card.setAttribute('data-id', task.id);
                card.onclick = () => window.openTaskModal(task.id);
                console.log("Rendering card for task:", task.id, task.title);
                card.ondragstart = (e) => dragTask(e);

                const priorityClass = task.priority ? task.priority.toLowerCase() : 'medium';
                const initials = (task.assigned_to || '').substring(0, 2).toUpperCase() || '?';

                card.innerHTML = `
                    <div class="card-priority ${priorityClass}">${task.priority || 'Medium'}</div>
                    <div class="card-title">${task.title}</div>
                    <div class="card-footer">
                        <span><i class="far fa-calendar-alt"></i> ${task.due_date ? new Date(task.due_date).toLocaleDateString() : 'Sin fecha'}</span>
                        <div class="card-user-avatar" title="${task.assigned_to || 'Sin asignar'}">
                            ${initials}
                        </div>
                    </div>
                `;
                list.appendChild(card);
            }
        });
    }

    // Set empty state for columns with no tasks
    lists.forEach(list => {
        if (list.children.length === 0) {
            list.innerHTML = '<div style="text-align:center; padding:15px; color:#ccc; font-style:italic; font-size:0.75rem">Sin tareas</div>';
        }
    });

    renderTasksALV(allTasks);
}

window.renderTasksALV = function (tasks) {
    const container = document.getElementById('task-alv-content');
    if (!container) return;
    if (!tasks || tasks.length === 0) {
        container.innerHTML = '<p style="text-align:center; padding:2rem; color:#666">No hay tareas para mostrar.</p>';
        return;
    }
    container.innerHTML = `
        <table class="task-alv-table">
            <thead>
                <tr>
                    <th>Título</th>
                    <th>Fase</th>
                    <th>Estado</th>
                    <th>Asignado</th>
                    <th>Vencimiento</th>
                    <th>Prioridad</th>
                </tr>
            </thead>
            <tbody>
                ${tasks.map(t => `
                    <tr style="cursor:pointer" onclick="window.openTaskModal('${t.id}')">
                        <td style="font-weight:600">${t.title}</td>
                        <td>${t.phase}</td>
                        <td><span class="status-badge" style="background:${getKanbanStatusColor(t.status)}">${t.status}</span></td>
                        <td>
                            <div style="display:flex; align-items:center; gap:8px">
                                <div class="card-user-avatar" style="width:20px; height:20px; font-size:0.6rem; color:white">${t.assigned_to ? t.assigned_to.substring(0, 2).toUpperCase() : '?'}</div>
                                ${t.assigned_to || 'Sin asignar'}
                            </div>
                        </td>
                        <td>${t.due_date ? new Date(t.due_date).toLocaleDateString() : '-'}</td>
                        <td><span class="card-priority ${t.priority ? t.priority.toLowerCase() : 'medium'}">${t.priority || 'Medium'}</span></td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    `;
}

function getKanbanStatusColor(status) {
    const s = (status || '').trim().toUpperCase();
    switch (s) {
        case 'OPEN': return '#e3f2fd';
        case 'TO DO': return '#f3e5f5';
        case 'DOING': return '#fff3e0';
        case 'ON-HOLD': return '#ffebee';
        case 'TESTING': return '#e0f2f1';
        case 'DONE': return '#e8f5e9';
        case 'CLOSED': return '#f5f5f5';
        default: return '#eee';
    }
}

// Drag & Drop Functions
window.allowDrop = (e) => e.preventDefault();

window.dragTask = (e) => {
    e.dataTransfer.setData("taskId", e.target.getAttribute('data-id'));
    e.target.classList.add('dragging');
};

window.dragEnter = (e) => {
    const col = e.target.closest('.kanban-column');
    if (col) col.classList.add('drag-over');
};

window.dragLeave = (e) => {
    const col = e.target.closest('.kanban-column');
    if (col) col.classList.remove('drag-over');
};

window.dropTask = async (e) => {
    e.preventDefault();
    const col = e.target.closest('.kanban-column');
    if (!col) return;

    col.classList.remove('drag-over');
    const taskId = e.dataTransfer.getData("taskId");
    const newStatus = col.getAttribute('data-status');


    const card = document.getElementById(`task-${taskId}`);
    card.classList.remove('dragging');

    // Optimistic update
    const newList = col.querySelector('.task-list');
    newList.appendChild(card);

    // DB Update
    if (supabaseClient) {
        const { error } = await supabaseClient
            .from('tasks')
            .update({ status: newStatus, updated_at: new Date() })
            .eq('id', taskId);

        if (error) {
            console.error("Error updating task status:", error);
            setTimeout(() => window.renderTaskManagement(), 500);
        } else {
            Toast.fire({ icon: 'success', title: 'Estado actualizado' });
            setTimeout(() => window.renderTaskManagement(), 500);
        }
    }
};

window.openTaskModal = async function (taskId = null) {
    console.log("openTaskModal - Opening modal for Task ID:", taskId);
    if (!supabaseClient || !state.selectedProject) {
        console.error("Supabase or Project missing:", { supabaseClient: !!supabaseClient, project: state.selectedProject });
        return;
    }

    let task = null;
    if (taskId) {
        try {
            const { data, error } = await supabaseClient.from('tasks').select('*').eq('id', taskId).single();
            if (error) throw error;
            task = data;
            console.log("openTaskModal - Data loaded:", task);
        } catch (err) {
            console.error("Error fetching task details:", err);
            taskId = null; // Revert to "New Task" if fetch fails
        }
    }

    // Get users for assignment - Role-based logic
    const specialRoles = ['Administrador', 'Management', 'jefe de proyecto'];
    const userRole = (state.currentUser?.role || '').trim().toLowerCase();
    const isSpecial = specialRoles.some(r => r.toLowerCase() === userRole);

    let usersList = [];
    if (isSpecial) {
        try {
            const { data: allDbUsers } = await supabaseClient.from('users').select('*');
            const userMap = new Map();
            (allDbUsers || []).forEach(u => {
                if (!u.email) return;
                const r = (u.role || '').trim().toLowerCase();
                const matchedSpecial = specialRoles.some(sr => sr.toLowerCase() === r);
                const p = (u.nombre_proyecto || u.project || '').trim().toLowerCase();
                const matchedProject = state.selectedProject.name && (p === state.selectedProject.name.trim().toLowerCase());

                if (matchedSpecial || matchedProject) {
                    userMap.set(u.email.toLowerCase(), u);
                }
            });
            usersList = Array.from(userMap.values());
        } catch (err) {
            console.error("Error fetching users list:", err);
            usersList = [state.currentUser];
        }
    } else {
        usersList = [state.currentUser];
    }

    const userOptions = usersList.map(u => {
        const uName = u.first_name || u.name || 'Usuario';
        const uLast = u.last_name || u.lastname || '';
        return `<option value="${u.email}" ${task?.assigned_to === u.email ? 'selected' : ''}>${uName} ${uLast}</option>`;
    }).join('');

    const assignmentHtml = isSpecial ?
        `<select id="swal-task-user" class="swal2-input" style="width:100%; font-size:1rem"><option value="">-- Sin asignar --</option>${userOptions}</select>` :
        `<input type="text" class="swal2-input" style="width:100%; font-size:1rem; background:#f5f5f5; cursor:not-allowed" value="${state.currentUser.name} ${state.currentUser.lastname || ''}" readonly>
         <input type="hidden" id="swal-task-user" value="${state.currentUser.email}">`;

    const result = await Swal.fire({
        title: taskId ? 'Editar Tarea' : 'Nueva Tarea',
        width: '480px',
        html: `
            <div style="text-align:left; font-size: 0.9rem;">
                <label style="font-weight:700">Título</label><input id="swal-task-title" class="swal2-input" style="width:100%; margin: 5px 0 10px 0; height: 35px;" placeholder="Título" value="${task?.title || ''}">
                <label style="font-weight:700">Descripción</label><textarea id="swal-task-desc" class="swal2-textarea" style="width:100%; margin: 5px 0 10px 0; height:60px; font-size: 0.85rem;" placeholder="Detalles">${task?.description || ''}</textarea>
                <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px">
                    <div><label style="font-weight:700">Fase</label><select id="swal-task-phase" class="swal2-input" style="width:100%; height: 35px; margin: 5px 0;">${PROJECT_PHASES_LIST.map(p => `<option value="${p}" ${task?.phase === p ? 'selected' : ''}>${p}</option>`).join('')}</select></div>
                    <div><label style="font-weight:700">Estado</label><select id="swal-task-status" class="swal2-input" style="width:100%; height: 35px; margin: 5px 0;">${KANBAN_STATES.map(s => `<option value="${s}" ${task?.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
                </div>
                <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px; margin-top:5px">
                    <div><label style="font-weight:700">Asignado</label>${assignmentHtml.replace(/class="swal2-input"/g, 'class="swal2-input" style="width:100%; height:35px; margin: 5px 0; font-size:0.85rem"')}</div>
                    <div><label style="font-weight:700">Prioridad</label><select id="swal-task-priority" class="swal2-input" style="width:100%; height: 35px; margin: 5px 0;"><option value="Low" ${task?.priority === 'Low' ? 'selected' : ''}>Baja</option><option value="Medium" ${task?.priority === 'Medium' || !task ? 'selected' : ''}>Media</option><option value="High" ${task?.priority === 'High' ? 'selected' : ''}>Alta</option></select></div>
                </div>
                <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px; margin-top:5px">
                    <div><label style="font-weight:700">Vencimiento</label><input id="swal-task-date" type="date" class="swal2-input" style="width:100%; height: 35px; margin: 5px 0;" value="${task?.due_date ? new Date(task.due_date).toISOString().split('T')[0] : ''}"></div>
                    <div><label style="font-weight:700">Color</label><input id="swal-task-color" type="color" class="swal2-input" style="width:100%; height:35px; padding:0; margin: 5px 0;" value="${task?.color || '#3498db'}"></div>
                </div>

                ${taskId ? `
                <div class="task-comments-section" style="margin-top:20px">
                    <label style="font-weight:700">Comentarios</label>
                    <div id="swal-comments-list" class="comment-list" style="max-height:150px; overflow-y:auto; border:1px solid #eee; padding:10px; margin-bottom:10px; background:#fafafa; border-radius:4px">Cargando comentarios...</div>
                    <div style="display:flex; gap:5px">
                        <input id="swal-new-comment" class="swal2-input" style="margin:0; flex-grow:1; font-size:0.9rem" placeholder="Añadir un comentario...">
                        <button type="button" class="btn btn-secondary" style="width:auto" onclick="submitTaskComment('${taskId}')">Enviar</button>
                    </div>
                </div>
                ` : ''}
            </div>
        `,
        showCancelButton: true,
        showDenyButton: !!taskId,
        confirmButtonText: taskId ? 'Guardar Cambios' : 'Crear Tarea',
        denyButtonText: 'Eliminar',
        cancelButtonText: 'Cancelar',
        confirmButtonColor: '#37E600',
        denyButtonColor: '#d33',
        cancelButtonColor: '#6c757d',
        didOpen: () => { if (taskId) loadTaskCommentsInModal(taskId); },
        preConfirm: () => {
            const titleEl = document.getElementById('swal-task-title');
            const title = titleEl ? titleEl.value : '';
            if (!title) { Swal.showValidationMessage('El título es obligatorio'); return false; }
            return {
                title,
                description: document.getElementById('swal-task-desc').value,
                phase: document.getElementById('swal-task-phase').value,
                status: document.getElementById('swal-task-status').value,
                assigned_to: document.getElementById('swal-task-user').value || null,
                priority: document.getElementById('swal-task-priority').value,
                due_date: document.getElementById('swal-task-date').value || null,
                color: document.getElementById('swal-task-color').value,
                project_id: parseInt(state.selectedProject.id),
                updated_at: new Date()
            };
        }
    });

    if (result.isConfirmed && result.value) {
        const formValues = result.value;
        console.log("openTaskModal - Saving Values:", formValues);
        if (taskId) {
            const { error } = await supabaseClient.from('tasks').update(formValues).eq('id', taskId);
            console.log("Update response:", { error });
            if (error) Swal.fire('Error', error.message, 'error');
            else { Toast.fire({ icon: 'success', title: 'Tarea actualizada' }); setTimeout(() => window.renderTaskManagement(), 500); }
        } else {
            const { error } = await supabaseClient.from('tasks').insert([formValues]);
            console.log("Insert response:", { error });
            if (error) Swal.fire('Error', error.message, 'error');
            else { Toast.fire({ icon: 'success', title: 'Tarea creada' }); setTimeout(() => window.renderTaskManagement(), 500); }
        }
    } else if (result.isDenied && taskId) {
        const deleteConfirm = await Swal.fire({
            title: '¿Eliminar tarea?',
            text: 'Esta acción no se puede deshacer',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Sí, eliminar',
            cancelButtonText: 'Cancelar',
            confirmButtonColor: '#d33'
        });
        if (deleteConfirm.isConfirmed) {
            const { error } = await supabaseClient.from('tasks').delete().eq('id', taskId);
            if (error) Swal.fire('Error', error.message, 'error');
            else { Toast.fire({ icon: 'success', title: 'Tarea eliminada' }); setTimeout(() => window.renderTaskManagement(), 500); }
        }
    }
}

async function loadTaskCommentsInModal(taskId) {
    const list = document.getElementById('swal-comments-list');
    if (!list || !supabaseClient) return;

    const { data: comments, error } = await supabaseClient
        .from('task_comments')
        .select('*')
        .eq('task_id', taskId)
        .order('created_at', { ascending: true });

    if (error) {
        list.innerHTML = '<p style="color:red">Error al cargar comentarios.</p>';
        return;
    }

    if (!comments || comments.length === 0) {
        list.innerHTML = '<p style="color:#999; font-style:italic; font-size:0.75rem;">No hay comentarios aún.</p>';
        return;
    }

    list.innerHTML = comments.map(c => `
        <div class="comment-item">
            <span class="comment-author">${c.user_email ? c.user_email.split('@')[0] : 'Sistema'}</span>
            <span class="comment-date">${new Date(c.created_at).toLocaleString()}</span>
            <div class="comment-text">${c.comment}</div>
        </div>
    `).join('');
    list.scrollTop = list.scrollHeight;
}

window.submitTaskComment = async function (taskId) {
    const input = document.getElementById('swal-new-comment');
    if (!input) return;
    const comment = input.value.trim();
    if (!comment || !supabaseClient) return;

    const { error } = await supabaseClient
        .from('task_comments')
        .insert([{
            task_id: taskId,
            user_email: state.currentUser.email,
            comment: comment
        }]);

    if (error) {
        console.error("Error submitting comment:", error);
    } else {
        input.value = '';
        loadTaskCommentsInModal(taskId);
    }
}

async function openDocumentModal(phase, type, docId = null) {
    let doc = null;
    if (docId) {
        const { data } = await supabaseClient.from('documentos').select('*').eq('id', docId).single();
        doc = data;
    }

    // Fetch master_lobs for the dropdown
    let lobOptions = '<option value="">(Sin LoB)</option>';
    if (supabaseClient) {
        const { data: lobs } = await supabaseClient.from('master_lobs').select('id_lob');
        if (lobs) {
            lobOptions += lobs.map(l => `<option value="${l.id_lob}" ${doc?.id_lob === l.id_lob ? 'selected' : ''}>${l.id_lob}</option>`).join('');
        }
    }

    // NEW: Fetch Workshops for the dropdown
    let wsOptions = '<option value="">(Sin Taller / Referencia)</option>';
    if (supabaseClient && state.selectedProject) {
        const { data: workshops } = await supabaseClient
            .from('project_workshops')
            .select('group_id, group_name')
            .eq('project_id', state.selectedProject.id);

        if (workshops) {
            const unique = {};
            workshops.forEach(w => { unique[w.group_id] = w.group_name || w.group_id; });
            wsOptions += Object.entries(unique).map(([id, name]) =>
                `<option value="${id}" ${doc?.nombre_taller === id ? 'selected' : ''}>${id} - ${name}</option>`
            ).join('');
        }
    }

    const { value: formValues } = await Swal.fire({
        title: docId ? 'Editar Documento' : `Añadir ${type}`,
        html: `
            <div style="text-align:left">
                <label>URL SharePoint / Enlace</label>
                <input id="swal-doc-url" class="swal2-input" placeholder="https://..." value="${doc?.url || ''}">
                <label>LOB (Line of Business)</label>
                <select id="swal-doc-lob" class="swal2-input" style="width:100%; margin: 10px 0;">
                    ${lobOptions}
                </select>
                <label>Nombre Taller / Referencia (Vincular a PRE)</label>
                <select id="swal-doc-taller" class="swal2-input" style="width:100%; margin: 10px 0;">
                    ${wsOptions}
                </select>
            </div>
        `,
        focusConfirm: false,
        showCancelButton: true,
        preConfirm: () => {
            const url = document.getElementById('swal-doc-url').value;
            const lob = document.getElementById('swal-doc-lob').value;
            const taller = document.getElementById('swal-doc-taller').value;
            if (!url && !lob && !taller) {
                Swal.showValidationMessage('Debes rellenar al menos uno de los campos');
                return false;
            }
            return { url, id_lob: lob, nombre_taller: taller };
        }
    });

    if (formValues) {
        const payload = {
            ...formValues,
            cliente: state.selectedProject.client,
            proyecto: state.selectedProject.id_proyecto || state.selectedProject.name,
            id_fase: phase,
            tipo_documento: type,
            fecha: new Date().toISOString().split('T')[0]
        };

        if (docId) {
            await supabaseClient.from('documentos').update(payload).eq('id', docId);
        } else {
            payload.numerador = await generateDocNumerador(phase);
            await supabaseClient.from('documentos').insert([payload]);
        }

        loadPhaseDocumentsTable(phase, `${phase.toLowerCase()}-doc-table-container`);
        updateDashboardKPIs();
        renderModuleContent(state.activeModule); // Refresh buttons to update badges
        Toast.fire({ icon: 'success', title: 'Documento guardado correctamente' });
    }
}

async function generateDocNumerador(phase) {
    const { data } = await supabaseClient.from('documentos').select('id').order('id', { ascending: false }).limit(1);
    const nextId = data && data.length > 0 ? data[0].id + 1 : 1;
    // Phase prefix + padding up to 15 chars total
    const strId = nextId.toString().padStart(15 - phase.length, '0');
    return phase + strId;
}

async function loadPhaseDocumentsTable(phase, containerId) {
    const container = document.getElementById(containerId);
    if (!container || !state.selectedProject) return;

    container.innerHTML = '<div style="text-align:center; padding:2rem;"><i class="fas fa-spinner fa-spin"></i> Cargando tabla...</div>';

    // In GES we show all project docs if needed, but the user asked for "filtered for client and project"
    // For specific phase titles: "filtered for client, project and Id_fase"
    let query = supabaseClient.from('documentos').select('*')
        .eq('cliente', state.selectedProject.client)
        .eq('proyecto', state.selectedProject.id_proyecto || state.selectedProject.name);

    if (phase !== 'GES') {
        query = query.eq('id_fase', phase);
    }

    const { data, error } = await query.order('id', { ascending: false });

    if (error || !data) {
        container.innerHTML = '<p>No se encontraron documentos registrados.</p>';
        return;
    }

    container.innerHTML = `
        <table class="sap-alv-grid">
            <thead>
                <tr>
                    <th>Num.</th>
                    <th>Tipo Documento</th>
                    ${phase === 'GES' ? '<th>Fase</th>' : ''}
                    <th>LoB</th>
                    <th>Taller</th>
                    <th>URL / SharePoint</th>
                    <th>Fecha</th>
                    <th style="width: 80px">Acciones</th>
                </tr>
            </thead>
            <tbody>
                ${data.map(d => `
                    <tr>
                        <td style="font-family:monospace; font-size: 0.85rem;">${d.numerador}</td>
                        <td>${d.tipo_documento}</td>
                        ${phase === 'GES' ? `<td><span class="badge" style="background:#e1f5fe; color:#01579b">${d.id_fase}</span></td>` : ''}
                        <td>${d.id_lob || '-'}</td>
                        <td>${d.nombre_taller || '-'}</td>
                        <td>
                            ${d.url ? `<a href="${d.url}" target="_blank" class="sap-link"><i class="fas fa-external-link-alt"></i> Abrir Documento</a>` : '-'}
                        </td>
                        <td>${new Date(d.fecha).toLocaleDateString('es-ES')}</td>
                        <td>
                            ${phase === 'GES' ? '-' : `
                                <button class="btn-icon" title="Editar" onclick="openDocumentModal('${d.id_fase}', '${d.tipo_documento}', ${d.id})"><i class="fas fa-edit"></i></button>
                                <button class="btn-icon" title="Borrar" onclick="deleteDocumentEntry(${d.id}, '${d.id_fase}')"><i class="fas fa-trash" style="color:#ff4444"></i></button>
                            `}
                        </td>
                    </tr>
                `).join('')}
                ${data.length === 0 ? `<tr><td colspan="${phase === 'GES' ? 8 : 7}" style="text-align:center; color:#999">No hay documentos registrados para esta selección.</td></tr>` : ''}
            </tbody>
        </table>
    `;
}

async function deleteDocumentEntry(id, phase) {
    const result = await Swal.fire({
        title: '¿Eliminar registro?',
        text: "Se borrará la referencia al documento de la base de datos.",
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#ff4444'
    });

    if (result.isConfirmed) {
        const { error } = await supabaseClient.from('documentos').delete().eq('id', id);
        if (error) Swal.fire('Error', error.message, 'error');
        else {
            loadPhaseDocumentsTable(phase, `${phase.toLowerCase()}-doc-table-container`);
            updateDashboardKPIs();
            renderModuleContent(state.activeModule); // Refresh buttons to update badges
            Toast.fire({ icon: 'success', title: 'Registro eliminado' });
        }
    }
}

async function filterProjectDocumentation() {
    const filterClient = document.getElementById('doc-filter-client')?.value || '';
    const filterProject = document.getElementById('doc-filter-project')?.value || '';
    const filterType = document.getElementById('doc-filter-type')?.value || '';
    const tbody = document.getElementById('doc-table-body');
    if (!tbody || !supabaseClient) return;

    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;"><i class="fas fa-spinner fa-spin"></i> Filtrando...</td></tr>';

    let query = supabaseClient.from('documentos').select('*');
    if (filterClient) query = query.eq('cliente', filterClient);
    if (filterProject) query = query.eq('proyecto', filterProject);
    if (filterType) query = query.eq('tipo_documento', filterType);

    const { data } = await query.order('id', { ascending: false });

    if (!data || data.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;">No se encontraron documentos con los filtros seleccionados.</td></tr>';
        return;
    }

    tbody.innerHTML = data.map(doc => `
        <tr>
            <td>${doc.cliente}</td>
            <td>${doc.proyecto}</td>
            <td>${doc.id_fase}</td>
            <td>${doc.tipo_documento}</td>
            <td>${doc.url ? `<a href="${doc.url}" target="_blank" class="sap-link"><i class="fas fa-file-alt"></i> Abrir Link</a>` : '-'}</td>
            <td>${new Date(doc.fecha).toLocaleDateString('es-ES')}</td>
        </tr>
    `).join('');
}

function renderEjecutarPhase() { renderGenericPhaseModule('EJE', 'Fase Ejecutar (EJE)'); }

async function updateDashboardKPIs() {
    if (!supabaseClient) return;

    // Get current project name/id for filtering
    const projectFilter = state.selectedProject ? (state.selectedProject.id_proyecto || state.selectedProject.name) : null;

    try {
        // 1. Total Documents (DOC)
        let docQuery = supabaseClient.from('documentos').select('id', { count: 'exact' });
        if (projectFilter) docQuery = docQuery.eq('proyecto', projectFilter);
        const { count: docCount } = await docQuery;
        const kpiDoc = document.getElementById('kpi-doc');
        if (kpiDoc) kpiDoc.textContent = docCount || 0;

        // 2. Phase-specific counts (KPI-xxx)
        const phases = ['DES', 'PRE', 'EXP', 'REA', 'DEPLOY', 'EJE', 'GES'];
        for (const phase of phases) {
            let pQuery = supabaseClient.from('documentos').select('id', { count: 'exact' }).eq('id_fase', phase);
            if (projectFilter) pQuery = pQuery.eq('proyecto', projectFilter);

            const { count } = await pQuery;
            const el = document.getElementById(`kpi-${phase.toLowerCase()}`);
            if (el) el.textContent = count || 0;
            else if (phase === 'DEPLOY') {
                const elDeploy = document.getElementById('kpi-deploy');
                if (elDeploy) elDeploy.textContent = count || 0;
            }
        }

    } catch (e) {
        console.error("Error updating KPIs:", e);
    }
}

async function renderMyProfile() {
    if (!state.currentUser) return;
    const user = state.currentUser;

    const { value: formValues } = await Swal.fire({
        title: 'Mi Perfil',
        html: `
            <div style="text-align:left">
                <div style="text-align:center; margin-bottom: 1rem;">
                    <img id="swal-profile-preview" src="${user.profile_image || user.image || 'assets/avatar.png'}" 
                         style="width:100px; height:100px; border-radius:50%; object-fit:cover; border:3px solid var(--primary-color)">
                    <br>
                    <input type="file" id="swal-profile-file" style="display:none" accept="image/*">
                    <button class="btn btn-outline-small" onclick="document.getElementById('swal-profile-file').click()" style="margin-top:0.5rem">Cambiar Foto</button>
                    <input type="hidden" id="swal-profile-base64" value="${user.profile_image || user.image || ''}">
                </div>
                <div class="swal-form-row" style="display:flex; gap:10px;">
                    <div style="flex:1">
                        <label>Nombre</label>
                        <input id="swal-user-name" class="swal2-input" style="width:100%; margin: 5px 0 15px 0;" value="${user.name || user.first_name || ''}">
                    </div>
                    <div style="flex:1">
                        <label>Apellidos</label>
                        <input id="swal-user-lastname" class="swal2-input" style="width:100%; margin: 5px 0 15px 0;" value="${user.lastname || user.last_name || ''}">
                    </div>
                </div>
                <label>Dirección</label>
                <input id="swal-user-address" class="swal2-input" style="width:100%; margin: 5px 0 15px 0;" value="${user.address || ''}">
                <label>Teléfono</label>
                <input id="swal-user-phone" class="swal2-input" style="width:100%; margin: 5px 0 15px 0;" value="${user.phone || ''}">
                <label>Nueva Contraseña (Dejar en blanco para no cambiar)</label>
                <input id="swal-user-pass" type="password" class="swal2-input" style="width:100%; margin: 5px 0 15px 0;" placeholder="••••••••">
            </div>
        `,
        didOpen: () => {
            const fileInput = document.getElementById('swal-profile-file');
            const preview = document.getElementById('swal-profile-preview');
            const base64Input = document.getElementById('swal-profile-base64');

            fileInput.addEventListener('change', (e) => {
                const file = e.target.files[0];
                if (file) {
                    const reader = new FileReader();
                    reader.onload = (event) => {
                        preview.src = event.target.result;
                        base64Input.value = event.target.result;
                    };
                    reader.readAsDataURL(file);
                }
            });
        },
        focusConfirm: false,
        showCancelButton: true,
        confirmButtonText: 'Guardar Cambios',
        cancelButtonText: 'Cancelar',
        preConfirm: () => {
            const pass = document.getElementById('swal-user-pass').value;
            return {
                first_name: document.getElementById('swal-user-name').value,
                last_name: document.getElementById('swal-user-lastname').value,
                address: document.getElementById('swal-user-address').value,
                phone: document.getElementById('swal-user-phone').value,
                profile_image: document.getElementById('swal-profile-base64').value,
                password: pass ? pass : user.password
            }
        }
    });

    if (formValues) {
        if (supabaseClient) {
            const { error } = await supabaseClient
                .from('users')
                .update(formValues)
                .eq('email', user.email);

            if (error) {
                Swal.fire('Error', error.message, 'error');
                return;
            }
        }

        // Update local state and storage
        state.currentUser = { ...state.currentUser, ...formValues };
        state.currentUser.name = formValues.first_name;
        state.currentUser.lastname = formValues.last_name;

        localStorage.setItem('altim_user', JSON.stringify(state.currentUser));
        updateUIForUser();
        Toast.fire({ icon: 'success', title: 'Perfil actualizado correctamente' });
    }
}

// --- START APPLICATION ---
document.addEventListener('DOMContentLoaded', init);
