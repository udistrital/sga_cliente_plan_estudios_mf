
import {
  Component,
  OnInit,
  ViewChild,
  signal,
  computed,
  effect
} from '@angular/core';

import { MatTableDataSource } from '@angular/material/table';
import { MatPaginator } from '@angular/material/paginator';

import { TranslateService } from '@ngx-translate/core';

import {
  animate,
  style,
  transition,
  trigger
} from '@angular/animations';

import { firstValueFrom } from 'rxjs';

import { ProyectoAcademicoService } from 'src/app/services/proyecto_academico.service';
import { PlanEstudiosService } from 'src/app/services/plan_estudios.service';
import { SgaMidService } from 'src/app/services/sga_mid.service';
import { EstadoAprobacion } from 'src/app/models/estado_aprobacion';

import { PopUpManager } from 'src/app/managers/popUpManager';

import { ROLES, ACTIONS } from 'src/app/models/diccionario';
import { PlanEstudio } from 'src/app/models/plan_estudio';

import { ImplicitAutenticationService } from
  'src/app/services/implicit_autentication.service';

import { decrypt } from 'src/utils/util-encrypt';

import { MatDialog } from '@angular/material/dialog';
import { CrearPlanesComponent } from './crear-planes/crear-planes.component';

interface PlanEstudioFila extends Record<string, any> {
  Id: number;
  ProyectoAcademicoId: number;

  plan_estudio: string;
  proyectoCurricular: string;
  resolucion: string | number;
  estado: string;
  totalCreditos: number;
  planPorCiclos: string;

  ver: AccionPlan;
  enviar: AccionPlan;
  ver_ob: AccionPlan;
}

interface AccionPlan {
  value: symbol | undefined;
  type: 'editar' | 'ver' | 'enviar';
  disabled: boolean;
  hidden?: boolean;
}

@Component({
  selector: 'app-pagina-inicio',
  templateUrl: './pagina-inicio.component.html',
  styleUrl: './pagina-inicio.component.scss',
  animations: [
    trigger('fadeInOut', [
      transition(':enter', [
        style({ transform: 'translateY(-100%)' }),
        animate('300ms ease-out', style({ transform: 'translateY(0)' }))
      ]),
      transition(':leave', [
        animate('300ms ease-out', style({ transform: 'translateY(150%)' }))
      ])
    ])
  ],
  standalone: false,
})
export class PaginaInicioComponent implements OnInit {

  // --------------------------------------------------
  // Columnas de la tabla
  // --------------------------------------------------

  readonly displayedColumnsPlanesEstudio = [
    'plan_estudios',
    'proyecto_curricular',
    'estado_proyecto',
    'resolucion',
    'estado',
    'total_creditos',
    'plan_estudios_ciclos',
    'ver_editar',
    'observacion',
    'enviar'
  ];

  // --------------------------------------------------
  // Signals: estado del componente
  // --------------------------------------------------

  readonly planesEstudio = signal<PlanEstudioFila[]>([]);

  readonly estadosAprobacion = signal<EstadoAprobacion[]>([]);

  readonly proyectos = signal<any[]>([]);

  readonly filtro = signal<string>('');

  readonly cargando = signal<boolean>(false);

  readonly errorCarga = signal<boolean>(false);

  // --------------------------------------------------
  // Datos derivados
  // --------------------------------------------------

  readonly planesFiltrados = computed(() => {
    const planes = this.planesEstudio();
    const termino = this.filtro().trim().toLocaleLowerCase();

    if (!termino) {
      return planes;
    }

    return planes.filter(plan =>
      (plan.plan_estudio ?? '')
        .toLocaleLowerCase()
        .includes(termino)
    );
  });

  readonly hayPlanes = computed(() =>
    this.planesEstudio().length > 0
  );

  readonly hayResultados = computed(() =>
    this.planesFiltrados().length > 0
  );

  // --------------------------------------------------
  // Angular Material
  // --------------------------------------------------

  readonly dataPlanesEstudio =
    new MatTableDataSource<PlanEstudioFila>([]);

  @ViewChild(MatPaginator)
  set paginator(paginator: MatPaginator) {
    if (paginator) {
      this.dataPlanesEstudio.paginator = paginator;
    }
  }

  // --------------------------------------------------
  // Información del usuario
  // --------------------------------------------------

  private personaId = 0;

  private personaRoles: string[] = [];

  private readonly rolesAdministrativos: string[] = [
    ROLES.ADMIN_SGA,
    ROLES.VICERRECTOR,
    ROLES.ASESOR_VICE
  ];

  private readonly rolesCoordinacion: string[] = [
    ROLES.COORDINADOR,
    ROLES.COORDINADOR_PREGADO,
    ROLES.COORDINADOR_POSGRADO,
    ROLES.ADMIN_DOCENCIA
  ];

  // --------------------------------------------------
  // Retorno desde Espacios Académicos
  // --------------------------------------------------

  private readonly CLAVE_RESULTADO_ESPACIO =
    'sga_resultado_espacio_academico';

  private planEstudioIdRetornado: number | null = null;

  // --------------------------------------------------
  // Constructor
  // --------------------------------------------------

  constructor(
    private readonly translate: TranslateService,
    private readonly popUpManager: PopUpManager,
    private readonly proyectoService: ProyectoAcademicoService,
    private readonly planEstudiosService: PlanEstudiosService,
    private readonly sgaMidService: SgaMidService,
    private readonly autenticationService: ImplicitAutenticationService,
    private readonly dialog: MatDialog
  ) {
    effect(() => {
      this.dataPlanesEstudio.data = this.planesFiltrados();
    });
  }

  // --------------------------------------------------
  // Inicialización
  // --------------------------------------------------

  async ngOnInit(): Promise<void> {
    await this.inicializarListado();

    this.detectarRegresoDesdeEspaciosAcademicos();

    if (this.planEstudioIdRetornado !== null) {
      // Buscar el plan dentro del arreglo que ya se cargó en Inicio.
      const plan = this.planesEstudio().find(
        item => Number(item.Id) === this.planEstudioIdRetornado
      );

      if (plan) {
        this.abrirDialogoCrearPlan(
          plan,
          'espacios-academicos'
        );
      } else {
        console.error(
          'No se encontró el plan retornado en el listado de Inicio:',
          this.planEstudioIdRetornado
        );
      }
    }
  }

  private async inicializarListado(): Promise<void> {
    this.cargando.set(true);
    this.errorCarga.set(false);

    try {
      const personaEncriptada = localStorage.getItem('persona_id');

      if (!personaEncriptada) {
        throw new Error('No se encontró el identificador del usuario.');
      }

      this.personaId = Number(decrypt(personaEncriptada));

      // Recuperar roles.
      this.personaRoles = await this.autenticarRoles();

      // Cargar proyectos y estados en paralelo.
      const [proyectos, estados] = await Promise.all([
        this.loadProyectos(),
        this.loadEstadosAprobacion()
      ]);

      this.proyectos.set(proyectos);
      this.estadosAprobacion.set(estados);

      // Cargar planes según el rol.
      await this.loadStudyPlanTable();

    } catch (error) {
      console.error('Error inicializando el listado de planes:', error);

      this.errorCarga.set(true);

      this.popUpManager.showErrorAlert(
        this.translate.instant('ERROR.persiste_error_comunique_OAS')
      );

    } finally {
      this.cargando.set(false);
    }
  }

  // --------------------------------------------------
  // Detectar retorno desde Espacios Académicos
  // --------------------------------------------------

  private detectarRegresoDesdeEspaciosAcademicos(): void {
    const resultadoGuardado = sessionStorage.getItem(
      this.CLAVE_RESULTADO_ESPACIO
    );

    // Si no existe información, continúa el flujo habitual.
    if (!resultadoGuardado) {
      console.log('Ingreso habitual a Planes de Estudio.');
      return;
    }

    try {
      const resultado = JSON.parse(resultadoGuardado);

      // Validar que realmente venga desde Espacios Académicos.
      if (
        resultado.origen !== 'espacios-academicos' ||
        resultado.accion !== 'regresar-planes-estudio'
      ) {
        return;
      }

      const planId = Number(resultado.planEstudioId);

      if (!Number.isFinite(planId) || planId <= 0) {
        console.error('El ID del plan recibido no es válido.');
        return;
      }

      this.planEstudioIdRetornado = planId;

      console.log('========== RETORNO DESDE ESPACIOS ACADÉMICOS ==========');
      console.log('Origen:', resultado.origen);
      console.log('Acción:', resultado.accion);
      console.log('ID del plan recibido:', this.planEstudioIdRetornado);
      console.log('Objeto completo:', resultado);
      console.log('=======================================================');

      // Eliminar el resultado después de recibirlo correctamente.
      sessionStorage.removeItem(this.CLAVE_RESULTADO_ESPACIO);

    } catch (error) {
      console.error(
        'Error detectando el retorno desde Espacios Académicos:',
        error
      );
    }
  }

  // --------------------------------------------------
  // Roles
  // --------------------------------------------------

  private async autenticarRoles(): Promise<string[]> {
    const roles = await this.getRoles();

    return Array.isArray(roles) ? roles : [];
  }

  private async getRoles(): Promise<string[]> {
    const roles: unknown = await this.autenticationService.getRole();

    if (!Array.isArray(roles)) {
      return [];
    }

    return roles.filter(
      (rol): rol is string => typeof rol === 'string'
    );
  }

  // --------------------------------------------------
  // Cargar proyectos curriculares
  // --------------------------------------------------

  private async loadProyectos(): Promise<any[]> {
    const respuesta = await firstValueFrom(
      this.proyectoService.get(
        'proyecto_academico_institucion?sortby=Nombre&order=asc&limit=0'
      )
    );

    return Array.isArray(respuesta) ? respuesta : [];
  }

  // --------------------------------------------------
  // Cargar planes de estudio
  // --------------------------------------------------

  private async loadPlanesEstudio(): Promise<PlanEstudio[]> {
    const respuesta: any = await firstValueFrom(
      this.planEstudiosService.get(
        'plan_estudio?query=activo:true&limit=0'
      )
    );

    return Array.isArray(respuesta?.Data)
      ? respuesta.Data
      : [];
  }

  // --------------------------------------------------
  // Cargar planes asociados al tercero
  // --------------------------------------------------

  private async loadPlanesEstudioPorTerceroVinculacion(
    terceroId: number
  ): Promise<PlanEstudio[]> {

    const respuesta: any = await firstValueFrom(
      this.sgaMidService.get(
        `plan_estudio/dependencia_vinculacion_tercero/${terceroId}`
      )
    );

    return Array.isArray(respuesta?.Data)
      ? respuesta.Data
      : [];
  }

  // --------------------------------------------------
  // Consulta de estados
  // --------------------------------------------------

  loadEstadosAprobacion(): Promise<EstadoAprobacion[]> {
    return new Promise<any>((resolve, reject) => {
      this.planEstudiosService
        .get('estado_aprobacion?query=activo:true&limit=0')
        .subscribe(
          (resp: any) => {
            if (resp?.Data?.length > 0) {
              resolve(resp.Data);
            } else {
              reject({ estado_aprobacion: null });
            }
          },
          (err) => {
            reject({ estado_aprobacion: err });
          }
        );
    });
  }

  // --------------------------------------------------
  // Determinar consulta según el rol
  // --------------------------------------------------

  private async loadStudyPlanTable(): Promise<void> {

    const esAdministrador = this.personaRoles.some(
      rol => this.rolesAdministrativos.includes(rol)
    );

    const esCoordinador = this.personaRoles.some(
      rol => this.rolesCoordinacion.includes(rol)
    );

    let planes: PlanEstudio[] = [];

    if (esAdministrador) {

      planes = await this.loadPlanesEstudio();

    } else if (esCoordinador) {

      planes = await this.loadPlanesEstudioPorTerceroVinculacion(
        this.personaId
      );

      if (planes.length === 0) {
        this.popUpManager.showErrorAlert(
          this.translate.instant(
            'plan_estudios.plan_estudios_sin_vinculacion_error'
          )
        );
      }

    } else {

      this.popUpManager.showErrorAlert(
        this.translate.instant(
          'plan_estudios.plan_estudios_sin_vinculacion_error'
        )
      );

      this.planesEstudio.set([]);
      return;
    }

    // Transformar los datos para la presentación.
    const planesPreparados = planes.map(plan =>
      this.organizarDatosTablaPlanEstudio(plan)
    );

    this.planesEstudio.set(planesPreparados);
  }

  // --------------------------------------------------
  // Preparar datos para la tabla
  // --------------------------------------------------

  private organizarDatosTablaPlanEstudio(
    plan: PlanEstudio
  ): PlanEstudioFila {

    const proyecto = this.proyectos().find(
      proyecto => proyecto.Id === (plan as any)['ProyectoAcademicoId']
    );

    const estadoAprobacion = (plan as any)['EstadoAprobacionId'];

    const fila: PlanEstudioFila = {
      ...(plan as any),
      plan_estudio: (plan as any)['Nombre'] ?? '',
      proyectoCurricular: proyecto?.Nombre ?? '',
      resolucion: (plan as any)['NumeroResolucion'] ?? '',
      estado: estadoAprobacion?.Id ?? '',
      totalCreditos: (plan as any)['TotalCreditos'] ?? 0,
      planPorCiclos: (plan as any)['EsPlanEstudioPadre']
        ? this.translate.instant('GLOBAL.si')
        : this.translate.instant('GLOBAL.no')
    };

    this.setButtonByStatePlan(fila);

    return fila;
  }

  private setButtonByStatePlan(plan: PlanEstudioFila): void {
    const estadoPlan = plan['EstadoAprobacionId'];

    // Buscar el estado correspondiente en el catálogo.
    const estado = this.estadosAprobacion().find(
      item => item.Id === estadoPlan?.Id
    );

    const codigoEstado = estado?.CodigoAbreviacion;

    const permiteEditar = codigoEstado === 'ED' || codigoEstado === 'OB';

    if (permiteEditar) {
      plan['ver'] = {
        value: ACTIONS.EDIT,
        type: 'editar',
        disabled: false
      };

      plan['enviar'] = {
        value: ACTIONS.SEND,
        type: 'enviar',
        disabled: false
      };

      const revisorId = plan['RevisorId'];

      if (
        revisorId === 0 ||
        revisorId === undefined ||
        revisorId === null
      ) {
        plan['ver_ob'] = {
          value: undefined,
          type: 'ver',
          disabled: true,
          hidden: true
        };
      } else {
        plan['ver_ob'] = {
          value: ACTIONS.VIEW,
          type: 'ver',
          disabled: false
        };
      }

    } else {
      plan['ver'] = {
        value: ACTIONS.VIEW,
        type: 'ver',
        disabled: false
      };

      plan['enviar'] = {
        value: undefined,
        type: 'enviar',
        disabled: true,
        hidden: true
      };

      plan['ver_ob'] = {
        value: undefined,
        type: 'ver',
        disabled: true,
        hidden: true
      };
    }
  }

  // --------------------------------------------------
  // Estado del proyecto curricular
  // --------------------------------------------------

  obtenerEstadoProyecto(plan: PlanEstudioFila): string {

    const proyecto = this.proyectos().find(
      p => p.Id === plan.ProyectoAcademicoId
    );

    if (!proyecto) {
      return '';
    }

    return proyecto.Activo ? 'Activo' : 'Inactivo';
  }

  // --------------------------------------------------
  // Filtro
  // --------------------------------------------------

  aplicarFiltro(event: Event): void {

    const input = event.target as HTMLInputElement;

    this.filtro.set(input.value);

    // Reiniciar la paginación al aplicar un filtro.
    this.dataPlanesEstudio.paginator?.firstPage();
  }

  limpiarFiltro(): void {
    this.filtro.set('');
    this.dataPlanesEstudio.paginator?.firstPage();
  }

  // --------------------------------------------------
  // Crear plan / abrir diálogo
  // --------------------------------------------------

  crearPlan(): void {
    this.abrirDialogoCrearPlan();
  }

  private abrirDialogoCrearPlan(
    planEstudio?: PlanEstudioFila,
    origen: 'tabla' | 'espacios-academicos' | 'nuevo' = 'nuevo'
  ): void {

    const esEdicion = !!planEstudio;

    // Buscar el proyecto curricular asociado al plan.
    const proyectoEncontrado = planEstudio
      ? this.proyectos().find(
          proyecto =>
            Number(proyecto.Id) === Number(planEstudio.ProyectoAcademicoId)
        )
      : null;

    // Construir el objeto que necesita CrearPlanesComponent.
    const proyectoSeleccionado = proyectoEncontrado
      ? {
          Id: proyectoEncontrado.Id,
          Nombre: proyectoEncontrado.Nombre
        }
      : null;

    console.log('========== ABRIENDO DIÁLOGO CREAR PLAN ==========');
    console.log('Modo edición:', esEdicion);
    console.log('Origen:', origen);
    console.log('Plan de estudios:', planEstudio);
    console.log('ID proyecto curricular:', planEstudio?.ProyectoAcademicoId);
    console.log('Proyecto curricular encontrado:', proyectoSeleccionado);
    console.log('=================================================');

    if (esEdicion && !proyectoSeleccionado) {
      console.error(
        'No se encontró el proyecto curricular asociado al plan:',
        planEstudio?.ProyectoAcademicoId
      );
    }

    const dialogRef = this.dialog.open(CrearPlanesComponent, {
      width: '95vw',
      height: '92vh',
      maxWidth: '1600px',
      maxHeight: '95vh',
      disableClose: true,
      panelClass: 'dialog-crear-plan',
      data: {
        proyectos: this.proyectos(),
        estados_aprobacion: this.estadosAprobacion(),

        esEdicion,
        origen,

        planEstudio: planEstudio ?? null,
        planEstudioId: planEstudio?.Id ?? null,

        // Proyecto curricular asociado al plan.
        proyectoSeleccionado
      }
    });

    dialogRef.afterClosed().subscribe(resultado => {
      if (resultado === true) {
        this.loadStudyPlanTable();
      }
    });
  }

  editarPlan(plan: PlanEstudioFila): void {
    if (!plan?.Id) {
      console.error('No se encontró el plan que se desea editar.');
      return;
    }

    this.abrirDialogoCrearPlan(
      plan,
      'tabla'
    );
  }

}
