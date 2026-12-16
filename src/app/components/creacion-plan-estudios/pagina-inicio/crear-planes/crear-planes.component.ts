
import {
  Component,
  OnInit,
  ViewChild,
  inject,
  signal
} from '@angular/core';

import { FormGroup } from '@angular/forms';
import { MatStepper } from '@angular/material/stepper';
import { MatTableDataSource } from '@angular/material/table';
import { MatPaginator } from '@angular/material/paginator';

import {
  CdkDragDrop,
  moveItemInArray
} from '@angular/cdk/drag-drop';

import {
  MAT_DIALOG_DATA,
  MatDialogRef,
  MatDialog
} from '@angular/material/dialog';

import { TranslateService } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';

import { PopUpManager } from 'src/app/managers/popUpManager';
import { UtilidadesService } from 'src/app/services/utilidades.service';
import { MODALS } from 'src/app/models/diccionario';
import { FORM_PLAN_ESTUDIO } from 'src/app/form-plan_estudio';
import { FormParams } from 'src/app/models/define-form-fields';

import { ProyectoAcademicoService } from 'src/app/services/proyecto_academico.service';
import { EspaciosAcademicosService } from 'src/app/services/espacios_academicos.service';
import { NewNuxeoService } from 'src/app/services/new_nuxeo.service';
import { PlanEstudiosService } from 'src/app/services/plan_estudios.service';
import { ParametrosService } from 'src/app/services/parametros.service';

import {
  PrerrequisitosDialogComponent,
  MateriaPrerequisito,
  PrerrequisitosDialogResult
} from './prerrequisitos-dialog/prerrequisitos-dialog.component';

// =========================================================
// INTERFACES Y TIPOS
// =========================================================

interface CrearPlanesDialogData {
  proyectos: any[];
  estados_aprobacion: any[];
}

type CodigoTipoMateria = 'OB' | 'O' | 'EE' | 'E';

type CampoTotal =
  | 'creditos'
  | 'htd'
  | 'htc'
  | 'hta'
  | 'O'
  | 'OB'
  | 'E'
  | 'EE';

// =========================================================
// COMPONENTE
// =========================================================

@Component({
  selector: 'app-crear-planes',
  templateUrl: './crear-planes.component.html',
  styleUrl: './crear-planes.component.scss',
  standalone: false
})
export class CrearPlanesComponent implements OnInit {

  // ---------------------------------------------------------
  // SERVICIOS
  // ---------------------------------------------------------

  private readonly translate = inject(TranslateService);

  private readonly dialogRef =
    inject<MatDialogRef<CrearPlanesComponent>>(MatDialogRef);

  private readonly popUpManager = inject(PopUpManager);

  private readonly projectService = inject(ProyectoAcademicoService);

  private readonly gestorDocumentalService = inject(NewNuxeoService);

  private readonly planEstudiosService = inject(PlanEstudiosService);

  private readonly espaciosService = inject(EspaciosAcademicosService);

  private readonly parametrosService = inject(ParametrosService);

  private readonly dialog = inject(MatDialog);

  readonly data = inject<CrearPlanesDialogData>(MAT_DIALOG_DATA);

  // ---------------------------------------------------------
  // FORMULARIO
  // ---------------------------------------------------------

  readonly formPlanEstudio = signal<FormParams | null>(null);

  formGroupPlanEstudio = new FormGroup({});

  readonly proyectoSeleccionado = signal<any | null>(null);

  // ---------------------------------------------------------
  // INFORMACIÓN PARAMÉTRICA
  // ---------------------------------------------------------

  readonly niveles = signal<any[]>([]);

  readonly proyectos = signal<any[]>([]);

  readonly estadosAprobacionPlan = signal<any[]>([]);

  readonly planEstudioCreado = signal<any | null>(null);

  readonly proyecto_id = signal<number | null>(null);

  // ---------------------------------------------------------
  // ESPACIOS ACADÉMICOS
  // ---------------------------------------------------------

  /**
   * Catálogo de espacios académicos del proyecto.
   *
   * Los espacios se consultan sin asignarles clasificación
   * ni relacionarlos automáticamente con tipos de materia.
   */
  readonly ListEspacios = signal<any[]>([]);

  readonly dataEspaciosAcademicos =
    new MatTableDataSource<any>([]);

  readonly filtroEspacios = signal('');

  @ViewChild('paginatorEspacios')
  set paginatorEspacios(paginator: MatPaginator | undefined) {
    if (paginator) {
      this.dataEspaciosAcademicos.paginator = paginator;
    }
  }

  // ---------------------------------------------------------
  // TIPOS DE MATERIA
  // ---------------------------------------------------------

  /**
   * Catálogo de tipos de materia obtenido desde parámetros.
   *
   * Los códigos permitidos son:
   * OB, O, EE y E.
   */
  readonly clasesEspaciosAcademicos = signal<any[]>([]);

  /**
   * Espacio académico seleccionado desde la tabla.
   */
  readonly espacioSeleccionado = signal<any | null>(null);

  /**
   * Tipo de materia seleccionado para el espacio.
   */
  readonly tipoMateriaSeleccionado = signal<any | null>(null);

  // ---------------------------------------------------------
  // SEMESTRES
  // ---------------------------------------------------------

  readonly dataSemestre =
    new MatTableDataSource<any[]>([]);

  readonly dataSemestreTotal = signal<any[][]>([]);

  readonly dataSemestreTotalTotal =
    new MatTableDataSource<any>([]);

  readonly punteroSemestrePlan = signal(0);

  // ---------------------------------------------------------
  // ESTADO DEL COMPONENTE
  // ---------------------------------------------------------

  readonly loading = signal(false);

  readonly enEdicionPlanEstudio = signal(true);

  readonly modoCreacion = signal(true);

  readonly numSemestresCompletado = signal(false);

  readonly habilitadoGenerarPlan = signal(false);

  // ---------------------------------------------------------
  // DOCUMENTOS
  // ---------------------------------------------------------

  readonly idsDocumentosSoporte = signal<number[]>([]);

  // ---------------------------------------------------------
  // COLUMNAS DE TABLAS
  // ---------------------------------------------------------

  /**
   * Estas columnas deben coincidir con los matColumnDef
   * declarados en el HTML.
   */
  displayedColumnsEspaciosAcademicos: string[] = [
    '#',
    'codigo',
    'nombre',
    'tipo_espacio',
    'creditos',
    'htd',
    'htc',
    'hta',
    'espacios_requeridos',
    'acciones'
  ];

  displayedColumnsSemestre: string[] = [
    'codigo',
    'nombre',
    'tipo_espacio',
    'creditos',
    'htd',
    'htc',
    'hta',
    'espacios_requeridos',
    'acciones'
  ];

  // ---------------------------------------------------------
  // TOTALES
  // ---------------------------------------------------------

  readonly camposTotales: CampoTotal[] = [
    'creditos',
    'htd',
    'htc',
    'hta',
    'O',
    'OB',
    'E',
    'EE'
  ];

  readonly formatototal = {
    nombre: 'TOTAL',
    creditos: 0,
    htd: 0,
    htc: 0,
    hta: 0,
    O: 0,
    OB: 0,
    E: 0,
    EE: 0
  };

  // =========================================================
  // INICIALIZACIÓN
  // =========================================================

  ngOnInit(): void {
    void this.inicializarFormulario();
  }

  private async inicializarFormulario(): Promise<void> {
    this.loading.set(true);

    try {
      this.cargarProyectosRecibidos();

      this.cargarEstadosAprobacionRecibidos();

      const niveles = await this.loadNivel();

      this.niveles.set(niveles);

      this.crearFormulario(FORM_PLAN_ESTUDIO);

    } catch (error) {
      console.error(
        'Error inicializando formulario de plan:',
        error
      );

      await this.popUpManager.showErrorAlert(
        this.translate.instant(
          'ERROR.persiste_error_comunique_OAS'
        )
      );

    } finally {
      this.loading.set(false);
    }
  }

  private cargarProyectosRecibidos(): void {
    const proyectosRecibidos = this.data?.proyectos;

    if (!Array.isArray(proyectosRecibidos)) {
      console.error(
        'Los proyectos recibidos no tienen el formato esperado.'
      );

      this.proyectos.set([]);
      return;
    }

    this.proyectos.set(proyectosRecibidos);
  }

  private cargarEstadosAprobacionRecibidos(): void {
    const estadosRecibidos = this.data?.estados_aprobacion;

    if (!Array.isArray(estadosRecibidos)) {
      console.error(
        'Los estados de aprobación recibidos no tienen el formato esperado.'
      );

      this.estadosAprobacionPlan.set([]);
      return;
    }

    this.estadosAprobacionPlan.set(estadosRecibidos);
  }

  private async loadNivel(): Promise<any[]> {
    const respuesta: any = await firstValueFrom(
      this.projectService.get(
        'nivel_formacion?query=Activo:true&sortby=Id&order=asc&limit=0'
      )
    );

    const niveles = Array.isArray(respuesta)
      ? respuesta
      : Array.isArray(respuesta?.Data)
        ? respuesta.Data
        : [];

    if (niveles.length === 0) {
      throw new Error(
        'No se encontraron niveles de formación.'
      );
    }

    return niveles;
  }

  private crearFormulario(formulario: FormParams): void {
    const formularioCopia =
      UtilidadesService.hardCopy(formulario) as FormParams;

    formularioCopia['nivel'].opciones =
      this.niveles().filter(
        nivel => nivel.NivelFormacionPadreId === null
      );

    formularioCopia['subnivel'].opciones = [];

    formularioCopia['proyectoCurricular'].opciones = [];

    this.formPlanEstudio.set(formularioCopia);
  }

  // =========================================================
  // CAMBIOS EN LOS CAMPOS DEL FORMULARIO
  // =========================================================

  cambioEn(event: any): void {
    if (!event) return;

    if (event.nivel) {
      const idNivel = Number(event.nivel.Id);

      if (!Number.isFinite(idNivel)) return;

      this.actualizarOpcionesPorNivel(idNivel);

      return;
    }

    if (event.subnivel) {
      const idSubnivel = Number(event.subnivel.Id);

      const idNivel = this.proyecto_id();

      if (!Number.isFinite(idSubnivel) || idNivel === null) {
        return;
      }

      const proyectosFiltrados =
        this.filtrarProyectos(idNivel, idSubnivel);

      this.actualizarProyectosFormulario(proyectosFiltrados);

      return;
    }

    if (event.proyectoCurricular) {
      this.seleccionarProyectoCurricular(
        event.proyectoCurricular
      );
    }
  }

  private filtrarSubniveles(idNivel: number): any[] {
    return this.niveles().filter(
      nivel =>
        Number(nivel.NivelFormacionPadreId?.Id) === idNivel
    );
  }

  private filtrarProyectos(
    idNivel: number,
    idSubnivel?: number | null
  ): any[] {
    return this.proyectos().filter(proyecto => {
      const nivelProyecto = proyecto.NivelFormacionId;

      if (!nivelProyecto) return false;

      if (idSubnivel !== null && idSubnivel !== undefined) {
        return Number(nivelProyecto.Id) === idSubnivel;
      }

      const nivelPrincipalProyecto =
        nivelProyecto.NivelFormacionPadreId?.Id ??
        nivelProyecto.Id;

      return Number(nivelPrincipalProyecto) === idNivel;
    });
  }

  private actualizarOpcionesPorNivel(idNivel: number): void {
    const formulario = this.formPlanEstudio();

    if (!formulario) return;

    this.proyecto_id.set(idNivel);

    const subniveles = this.filtrarSubniveles(idNivel);

    const proyectosFiltrados =
      this.filtrarProyectos(idNivel);

    formulario['subnivel'].opciones = subniveles;

    formulario['proyectoCurricular'].opciones =
      proyectosFiltrados;
  }

  private actualizarProyectosFormulario(
    proyectosFiltrados: any[]
  ): void {
    const formulario = this.formPlanEstudio();

    if (!formulario) return;

    formulario['proyectoCurricular'].opciones =
      proyectosFiltrados;
  }

  asignarForm(event: FormGroup): void {
    queueMicrotask(() => {
      this.formGroupPlanEstudio = event;
    });
  }

  actualizarForm(event: FormGroup): void {
    if (this.formGroupPlanEstudio !== event) {
      this.formGroupPlanEstudio = event;
    }
  }

  private seleccionarProyectoCurricular(proyecto: any): void {
    if (!proyecto) return;

    this.proyectoSeleccionado.set(proyecto);

    const codigoProyecto = proyecto.Id;

    const planPorCiclos = 'No';

    const formulario = this.formPlanEstudio();

    if (formulario) {
      formulario['codigoProyecto'].valor = codigoProyecto;

      formulario['planPorCiclos'].valor = planPorCiclos;
    }

    this.formGroupPlanEstudio.patchValue({
      codigoProyecto,
      planPorCiclos
    });
  }

  // =========================================================
  // DOCUMENTOS
  // =========================================================

  async cargarArchivos(archivos: any[]): Promise<number[]> {
    if (!Array.isArray(archivos) || archivos.length === 0) {
      return [];
    }

    try {
      const respuesta: any[] = await firstValueFrom(
        this.gestorDocumentalService.uploadFiles(archivos)
      );

      return respuesta.map((documento: any) => {
        const id = documento?.res?.Id;

        if (id === undefined || id === null) {
          throw new Error(
            'La respuesta del gestor documental no contiene el ID del archivo.'
          );
        }

        return Number(id);
      });

    } catch (error) {
      console.error(
        'Error cargando los documentos:',
        error
      );

      throw error;
    }
  }

  private prepararArchivos(): any[] {
    const ID_TIPO_DOCUMENTO = 72;

    const formulario = this.formPlanEstudio();

    if (!formulario) {
      throw new Error(
        'No se encontró la configuración del formulario.'
      );
    }

    const archivosLocales =
      formulario['soportes']?.archivosLocal ?? [];

    return archivosLocales
      .filter((archivo: any) => !archivo.err)
      .map((archivo: any) => {
        const file: File = archivo.file;

        if (!(file instanceof File)) {
          throw new Error(
            'Uno de los documentos adjuntos no es válido.'
          );
        }

        return {
          IdDocumento: ID_TIPO_DOCUMENTO,
          nombre: file.name.split('.')[0],
          descripcion: 'Soporte Plan de Estudios',
          metadatos: {},
          file
        };
      });
  }

  // =========================================================
  // GUARDAR PRIMER PASO
  // =========================================================

  async guardar(stepper: MatStepper): Promise<void> {
    if (this.loading()) return;

    this.formGroupPlanEstudio.markAllAsTouched();

    this.formGroupPlanEstudio.updateValueAndValidity();

    if (this.formGroupPlanEstudio.invalid) {
      await this.popUpManager.showErrorAlert(
        'Debes completar correctamente todos los campos obligatorios antes de continuar.'
      );

      return;
    }

    const proyectoFormulario =
      this.formGroupPlanEstudio.get('proyectoCurricular')?.value;

    if (proyectoFormulario) {
      this.seleccionarProyectoCurricular(proyectoFormulario);
    }

    const proyecto = this.proyectoSeleccionado();

    if (!proyecto?.Id) {
      await this.popUpManager.showErrorAlert(
        'Debes seleccionar un proyecto curricular.'
      );

      return;
    }

    const numeroSemestres = Number(
      this.formGroupPlanEstudio.get('numeroSemestres')?.value
    );

    if (
      !Number.isInteger(numeroSemestres) ||
      numeroSemestres <= 0
    ) {
      await this.popUpManager.showErrorAlert(
        'Debes indicar una cantidad válida de semestres.'
      );

      return;
    }

    const result = await this.popUpManager.showPopUpGeneric(
      this.translate.instant('plan_estudios.plan_estudios'),
      this.translate.instant('plan_estudios.seguro_crear'),
      MODALS.INFO,
      true
    );

    if (!result.isConfirmed) return;

    this.loading.set(true);

    try {
      let idsDocumentos = this.idsDocumentosSoporte();

      if (idsDocumentos.length === 0) {
        const archivos = this.prepararArchivos();

        idsDocumentos = await this.cargarArchivos(archivos);

        this.idsDocumentosSoporte.set(idsDocumentos);
      }

      console.log(
        'IDs de documentos devueltos por Nuxeo:',
        idsDocumentos
      );

      let planCreado = this.planEstudioCreado();

      if (!planCreado) {
        planCreado = await this.crearPlanEstudio();
      }

      console.log(
        'Plan disponible para continuar:',
        planCreado
      );

      await this.cargarVistaEspaciosAcademicos(
        Number(proyecto.Id),
        numeroSemestres,
        stepper
      );

    } catch (error) {
      console.error(
        'Error durante la creación del plan:',
        error
      );

      await this.popUpManager.showErrorAlert(
        'No fue posible crear el plan de estudios. Verifica la información e inténtalo nuevamente.'
      );

    } finally {
      this.loading.set(false);
    }
  }

  prepareIds2Stringify(
    idsArchivos: number[],
    nameField: string
  ): string {
    const result: any = {};

    result[nameField] = idsArchivos ?? [];

    return JSON.stringify(result);
  }

  private obtenerValoresFormulario(): any {
    if (!this.formGroupPlanEstudio) {
      throw new Error(
        'El formulario todavía no ha sido inicializado.'
      );
    }

    const valores = this.formGroupPlanEstudio.getRawValue();

    console.log('Valores del formulario:', valores);

    return valores;
  }

  private construirPlanEstudio(): any {
    const valores = this.obtenerValoresFormulario();

    const proyecto = valores.proyectoCurricular;

    if (!proyecto?.Id) {
      throw new Error(
        'No se encontró el proyecto curricular seleccionado.'
      );
    }

    const estadoEdicion = this.estadosAprobacionPlan().find(
      (estado: any) =>
        estado.CodigoAbreviacion === 'ED'
    );

    if (!estadoEdicion) {
      throw new Error(
        'No se encontró el estado de aprobación En Edición.'
      );
    }

    const soporteDocumental = this.prepareIds2Stringify(
      this.idsDocumentosSoporte(),
      'SoporteDocumental'
    );

    const planEstudio = {
      Nombre: String(
        valores.nombrePlanEstudio ?? ''
      ).trim(),

      CodigoAbreaviacion: '',

      Codigo: String(
        valores.codigoPlanEstudio ?? ''
      ),

      ProyectoAcademicoId: Number(proyecto.Id),

      TotalCreditos: Number(
        valores.totalCreditosPrograma
      ),

      NumeroSemestres: Number(
        valores.numeroSemestres
      ),

      NumeroResolucion: Number(
        valores.numeroResolucion
      ),

      AnoResolucion: Number(
        valores.anioResolucion
      ),

      EspaciosSemestreDistribucion: '',

      ResumenPlanEstudios: '',

      SoporteDocumental: soporteDocumental,

      Observacion: '',

      RevisorId: 0,

      RevisorRol: '',

      Activo: true,

      EsPlanEstudioPadre: false,

      EstadoAprobacionId: estadoEdicion
    };

    console.log(
      'Objeto para crear el plan de estudios:',
      planEstudio
    );

    return planEstudio;
  }

  private async crearPlanEstudio(): Promise<any> {
    const planEstudioBody = this.construirPlanEstudio();

    const respuesta: any = await firstValueFrom(
      this.planEstudiosService.post(
        'plan_estudio/',
        planEstudioBody
      )
    );

    const planCreado = respuesta?.Data;

    if (!planCreado?.Id) {
      throw new Error(
        'El backend no devolvió el identificador del plan de estudios creado.'
      );
    }

    this.planEstudioCreado.set(planCreado);

    console.log('Plan de estudios creado:', planCreado);

    console.log('ID del plan creado:', planCreado.Id);

    return planCreado;
  }

  // =========================================================
  // CARGAR VISTA DE ESPACIOS ACADÉMICOS
  // =========================================================

  private async cargarVistaEspaciosAcademicos(
    idProyecto: number,
    numeroSemestres: number,
    stepper: MatStepper
  ): Promise<void> {
    this.loading.set(true);

    try {
      await Promise.all([
        this.consultarEspaciosAcademicos(idProyecto),
        this.consultarTiposMateria()
      ]);

      this.inicializarSemestres(numeroSemestres);

      this.modoCreacion.set(false);

      this.enEdicionPlanEstudio.set(false);

      stepper.next();

    } catch (error) {
      console.error(
        'Error cargando espacios académicos:',
        error
      );

      await this.popUpManager.showErrorAlert(
        'No fue posible consultar los espacios académicos o los tipos de materia.'
      );

    } finally {
      this.loading.set(false);
    }
  }

  // =========================================================
  // CONSULTAR ESPACIOS ACADÉMICOS
  // =========================================================

  /**
   * Consulta los espacios académicos del proyecto.
   *
   * No se consulta ni se utiliza el catálogo de tipos
   * para clasificar o modificar los espacios.
   */
  private async consultarEspaciosAcademicos(
    idProyecto: number
  ): Promise<any[]> {
    try {
      const respuesta: any = await firstValueFrom(
        this.espaciosService.get(
          // `espacio-academico?query=proyecto_academico_0001111id:${idProyecto}`
          `espacio-academico?query=proyecto_academico_id:26`
        )
      );

      const espacios = Array.isArray(respuesta?.Data)
        ? respuesta.Data
        : [];

      const espaciosNormalizados = espacios.map(
        (espacio: any) => this.normalizarEspacio(espacio)
      );

      this.ListEspacios.set(espaciosNormalizados);

      this.actualizarEspaciosDisponibles();

      console.log(
        'Espacios académicos disponibles:',
        espaciosNormalizados
      );

      return espaciosNormalizados;

    } catch (error) {
      console.error(
        'Error consultando espacios académicos:',
        error
      );

      this.ListEspacios.set([]);

      this.dataEspaciosAcademicos.data = [];

      throw error;
    }
  }

  /**
   * Normaliza únicamente la información propia
   * del espacio académico.
   */
  private normalizarEspacio(espacio: any): any {
    const distribucion = espacio?.distribucion_horas ?? {};

    const id =
      espacio?._id ??
      espacio?.Id ??
      espacio?.id ??
      '';

    return {
      ...espacio,

      Id: String(id),

      codigo: espacio?.codigo ?? '',

      codigo_abreviacion:
        espacio?.codigo_abreviacion ?? '',

      nombre: espacio?.nombre ?? 'Sin nombre',

      creditos: Number(
        espacio?.creditos ?? 0
      ),

      htd: Number(
        distribucion?.HTD ??
        distribucion?.htd ??
        0
      ),

      htc: Number(
        distribucion?.HTC ??
        distribucion?.htc ??
        0
      ),

      hta: Number(
        distribucion?.HTA ??
        distribucion?.hta ??
        0
      ),

      // Estos campos se asignan al seleccionar el tipo.
      tipo_materia_id: null,

      tipo_materia_str: null,

      // Los prerrequisitos se asignan al agregar al semestre.
      EspaciosRequeridos: {
        Id: 'NA'
      },

      ENFQ_TEO: Number(
        distribucion?.ENFQ_TEO ?? 0
      ),

      ENFQ_PRAC: Number(
        distribucion?.ENFQ_PRAC ?? 0
      ),

      ENFQ_TEOPRAC: Number(
        distribucion?.ENFQ_TEOPRAC ?? 0
      )
    };
  }

  // =========================================================
  // CONSULTAR TIPOS DE MATERIA
  // =========================================================

  /**
   * Consulta los tipos de materia desde el catálogo
   * de parámetros TipoParametroId 51.
   *
   * No realiza cruces con los espacios académicos.
   * Únicamente alimenta la tabla de selección del HTML.
   */
  private async consultarTiposMateria(): Promise<any[]> {
    const respuesta: any = await firstValueFrom(
      this.parametrosService.get(
        'parametro?query=Activo:true,TipoParametroId:51&sortby=Nombre&order=asc&limit=0'
      )
    );

    const parametros = Array.isArray(respuesta?.Data)
      ? respuesta.Data
      : [];

    const tipos = parametros
      .map((parametro: any) => {
        const codigo = String(
          parametro.CodigoAbreviacion ??
          parametro.codigo_abreviacion ??
          parametro.codigo ??
          parametro.Codigo ??
          ''
        ).trim().toUpperCase();

        return {
          ...parametro,

          Id: Number(parametro.Id),

          CodigoAbreviacion: codigo
        };
      })
      .filter((tipo: any) => {
        return (
          Number.isSafeInteger(tipo.Id) &&
          tipo.Id > 0 &&
          ['OB', 'O', 'EE', 'E'].includes(
            tipo.CodigoAbreviacion
          )
        );
      });

    if (tipos.length === 0) {
      throw new Error(
        'No se encontraron tipos de materia disponibles.'
      );
    }

    this.clasesEspaciosAcademicos.set(tipos);

    console.log(
      'Tipos de materia disponibles:',
      tipos
    );

    return tipos;
  }

  // =========================================================
  // INICIALIZAR SEMESTRES
  // =========================================================

  private inicializarSemestres(
    cantidadSemestres: number
  ): void {
    const semestres: any[][] = Array.from(
      { length: cantidadSemestres },
      () => []
    );

    this.dataSemestre.data = semestres;

    this.punteroSemestrePlan.set(0);

    this.numSemestresCompletado.set(true);

    this.espacioSeleccionado.set(null);

    this.tipoMateriaSeleccionado.set(null);

    this.actualizarEspaciosDisponibles();

    this.actualizarTotales();
  }

  seleccionarSemestre(numero: number): void {
    if (
      numero < 0 ||
      numero >= this.dataSemestre.data.length
    ) {
      return;
    }

    this.punteroSemestrePlan.set(numero);

    // Limpiar la selección cuando cambia el semestre.
    this.espacioSeleccionado.set(null);

    this.tipoMateriaSeleccionado.set(null);
  }

  // =========================================================
  // IDENTIFICACIÓN DE ESPACIOS
  // =========================================================

  private obtenerIdEspacio(espacio: any): string {
    const id =
      espacio?._id ??
      espacio?.Id ??
      espacio?.id;

    return id !== null && id !== undefined
      ? String(id).trim()
      : '';
  }

  private obtenerClaveEspacio(espacio: any): string {
    const id = this.obtenerIdEspacio(espacio);

    if (id) {
      return `id:${id}`;
    }

    const codigo =
      espacio?.codigo ??
      espacio?.codigo_abreviacion;

    if (codigo) {
      return `codigo:${String(codigo).trim()}`;
    }

    return [
      espacio?.nombre ?? '',
      espacio?.creditos ?? 0,
      espacio?.grupo ?? ''
    ].join('|');
  }

  // =========================================================
  // ESPACIOS DISPONIBLES
  // =========================================================

  /**
   * Excluye de la tabla los espacios que ya fueron
   * agregados a cualquiera de los semestres.
   */
  private actualizarEspaciosDisponibles(): void {
    const espaciosAsignados = new Set(
      this.dataSemestre.data
        .flat()
        .map(espacio =>
          this.obtenerClaveEspacio(espacio)
        )
    );

    const disponibles = this.ListEspacios().filter(
      espacio =>
        !espaciosAsignados.has(
          this.obtenerClaveEspacio(espacio)
        )
    );

    this.dataEspaciosAcademicos.data = disponibles;

    this.dataEspaciosAcademicos.filter =
      this.filtroEspacios().trim().toLowerCase();

    this.dataEspaciosAcademicos.paginator?.firstPage();
  }

  // =========================================================
  // BUSCADOR DE ESPACIOS
  // =========================================================

  aplicarFiltro(event: Event): void {
    const valor = (
      event.target as HTMLInputElement
    ).value;

    this.filtroEspacios.set(valor);

    this.dataEspaciosAcademicos.filter =
      valor.trim().toLowerCase();

    this.dataEspaciosAcademicos.paginator?.firstPage();
  }

  // =========================================================
  // SELECCIONAR ESPACIO ACADÉMICO
  // =========================================================

  /**
   * Selecciona un espacio desde la tabla de disponibles.
   *
   * No lo agrega todavía al semestre.
   * Primero se debe seleccionar el tipo de materia.
   *
   * Si recibe null, cancela la selección actual.
   */
  seleccionarEspacio(espacio: any | null): void {
    if (!espacio) {
      this.espacioSeleccionado.set(null);

      this.tipoMateriaSeleccionado.set(null);

      return;
    }

    this.espacioSeleccionado.set(espacio);

    // Cada espacio debe tener una selección de tipo independiente.
    this.tipoMateriaSeleccionado.set(null);

    console.log(
      'Espacio académico seleccionado:',
      espacio
    );
  }

  // =========================================================
  // SELECCIONAR TIPO DE MATERIA
  // =========================================================

  /**
   * Selecciona el tipo de materia que tendrá el espacio.
   *
   * Este método NO agrega el espacio al semestre.
   * La incorporación ocurre al pulsar el botón Agregar.
   */
  seleccionarTipoMateria(tipo: any): void {
    if (!tipo) {
      this.tipoMateriaSeleccionado.set(null);

      return;
    }

    const tipoEncontrado =
      this.clasesEspaciosAcademicos().find(
        (item: any) =>
          Number(item.Id) === Number(tipo.Id)
      );

    if (!tipoEncontrado) {
      console.warn(
        'El tipo seleccionado no pertenece al catálogo consultado:',
        tipo
      );

      return;
    }

    this.tipoMateriaSeleccionado.set(tipoEncontrado);

    console.log(
      'Tipo de materia seleccionado:',
      tipoEncontrado
    );
  }

  // =========================================================
  // AGREGAR ESPACIO SELECCIONADO
  // =========================================================

  /**
   * Construye el objeto del espacio académico con su tipo.
   *
   * Los campos que se agregan son:
   *
   * tipo_materia_id: ID numérico del parámetro.
   * tipo_materia_str: OB, O, EE o E.
   *
   * Después continúa el flujo de prerrequisitos.
   */
  async agregarEspacioSeleccionado(): Promise<void> {
    const espacio = this.espacioSeleccionado();

    const tipo = this.tipoMateriaSeleccionado();

    if (!espacio) {
      await this.popUpManager.showErrorAlert(
        'Debes seleccionar un espacio académico.'
      );

      return;
    }

    if (!tipo) {
      await this.popUpManager.showErrorAlert(
        'Debes seleccionar el tipo de materia.'
      );

      return;
    }

    const tipoId = Number(tipo.Id);

    const tipoCodigo = String(
      tipo.CodigoAbreviacion ??
      tipo.codigo_abreviacion ??
      tipo.codigo ??
      tipo.Codigo ??
      ''
    ).trim().toUpperCase();

    const tiposPermitidos: CodigoTipoMateria[] = [
      'OB',
      'O',
      'EE',
      'E'
    ];

    if (
      !Number.isSafeInteger(tipoId) ||
      tipoId <= 0 ||
      !tiposPermitidos.includes(
        tipoCodigo as CodigoTipoMateria
      )
    ) {
      await this.popUpManager.showErrorAlert(
        'El tipo de materia seleccionado no es válido.'
      );

      return;
    }

    const espacioConTipo = {
      ...espacio,

      tipo_materia_id: tipoId,

      tipo_materia_str: tipoCodigo
    };

    console.log(
      'Espacio académico preparado para agregar:',
      espacioConTipo
    );

    // Limpiar la selección visual.
    this.espacioSeleccionado.set(null);

    this.tipoMateriaSeleccionado.set(null);

    // Continuar con el flujo de prerrequisitos.
    await this.continuarFlujoPrerrequisitos(
      espacioConTipo
    );
  }

  // =========================================================
  // PRERREQUISITOS
  // =========================================================

  /**
   * Aplica las reglas de prerrequisitos después de seleccionar
   * el tipo de materia.
   *
   * Primer semestre:
   * No requiere prerrequisitos.
   *
   * Semestres posteriores:
   * Abre el diálogo para seleccionar materias anteriores.
   */
  private async continuarFlujoPrerrequisitos(
    espacio: any
  ): Promise<void> {
    const semestreDestino = this.punteroSemestrePlan();

    if (
      semestreDestino < 0 ||
      semestreDestino >= this.dataSemestre.data.length
    ) {
      return;
    }

    // Primer semestre: no hay semestres anteriores.
    if (semestreDestino === 0) {
      this.agregarEspacioAlSemestre(
        espacio,
        semestreDestino,
        []
      );

      return;
    }

    const materiasDisponibles =
      this.obtenerMateriasSemestresAnteriores(
        semestreDestino
      );

    const dialogRef = this.dialog.open(
      PrerrequisitosDialogComponent,
      {
        width: '550px',
        maxWidth: '95vw',
        disableClose: true,
        data: {
          materia: `${espacio.codigo ?? ''} - ${espacio.nombre ?? ''}`,

          semestreDestino: semestreDestino + 1,

          materiasDisponibles
        }
      }
    );

    const resultado: PrerrequisitosDialogResult | null =
      await firstValueFrom(
        dialogRef.afterClosed()
      );

    // Si se cancela el diálogo, no se agrega la materia.
    if (!resultado) {
      return;
    }

    const idsPrerequisitos =
      resultado.tienePrerequisitos
        ? resultado.ids
        : [];

    this.agregarEspacioAlSemestre(
      espacio,
      semestreDestino,
      idsPrerequisitos
    );
  }

  // =========================================================
  // MATERIAS DE SEMESTRES ANTERIORES
  // =========================================================

  /**
   * Obtiene las materias de todos los semestres anteriores
   * al semestre que se está parametrizando.
   */
  private obtenerMateriasSemestresAnteriores(
    semestreDestino: number
  ): MateriaPrerequisito[] {
    const materias: MateriaPrerequisito[] = [];

    const semestresAnteriores =
      this.dataSemestre.data.slice(
        0,
        semestreDestino
      );

    semestresAnteriores.forEach(
      (espacios: any[], index: number) => {
        espacios.forEach((espacio: any) => {
          const id = this.obtenerIdEspacio(espacio);

          if (!id) return;

          if (
            materias.some(
              materia => materia.id === id
            )
          ) {
            return;
          }

          materias.push({
            id,

            codigo: espacio.codigo ?? '',

            nombre: espacio.nombre ?? 'Sin nombre',

            semestre: index + 1
          });
        });
      }
    );

    console.log(
      `Materias disponibles como prerrequisitos para semestre ${semestreDestino + 1}:`,
      materias
    );

    return materias;
  }

  // =========================================================
  // AGREGAR ESPACIO AL SEMESTRE
  // =========================================================

  /**
   * Incorpora el espacio al semestre seleccionado.
   *
   * Conserva:
   * - Datos originales del espacio.
   * - tipo_materia_id.
   * - tipo_materia_str.
   * - EspaciosRequeridos.
   */
  private agregarEspacioAlSemestre(
    espacio: any,
    indiceSemestre: number,
    idsPrerequisitos: string[]
  ): void {
    const materiasSemestre =
      this.dataSemestre.data[indiceSemestre];

    if (!materiasSemestre) return;

    const materiasAnteriores =
      this.obtenerMateriasSemestresAnteriores(
        indiceSemestre
      );

    const idsPermitidos = new Set(
      materiasAnteriores.map(
        materia => materia.id
      )
    );

    const idsValidos = [
      ...new Set(
        (idsPrerequisitos ?? [])
          .map(id => String(id).trim())
          .filter(
            id =>
              id !== '' &&
              idsPermitidos.has(id)
          )
      )
    ];

    const espacioConPrerequisitos = {
      ...espacio,

      tipo_materia_id: Number(
        espacio.tipo_materia_id
      ),

      tipo_materia_str: String(
        espacio.tipo_materia_str ?? ''
      ).trim().toUpperCase(),

      EspaciosRequeridos: {
        Id: idsValidos.length > 0
          ? idsValidos
          : 'NA'
      }
    };

    const idNuevo = this.obtenerIdEspacio(
      espacioConPrerequisitos
    );

    const claveNueva = this.obtenerClaveEspacio(
      espacioConPrerequisitos
    );

    const yaExiste = materiasSemestre.some(
      (materia: any) =>
        this.obtenerIdEspacio(materia) === idNuevo ||
        this.obtenerClaveEspacio(materia) === claveNueva
    );

    if (yaExiste) {
      return;
    }

    const nuevosSemestres =
      this.dataSemestre.data.map(
        semestre => [...semestre]
      );

    nuevosSemestres[indiceSemestre].push(
      espacioConPrerequisitos
    );

    this.dataSemestre.data = nuevosSemestres;

    this.actualizarEspaciosDisponibles();

    this.actualizarTotales();

    console.log(
      'Espacio agregado al semestre:',
      espacioConPrerequisitos
    );
  }

  // =========================================================
  // REORDENAR ESPACIOS ACADÉMICOS
  // =========================================================

  reordenarEspacios(
    event: CdkDragDrop<any[]>,
    numeroSemestre: number
  ): void {
    if (
      event.previousIndex === event.currentIndex
    ) {
      return;
    }

    const semestresActuales =
      this.dataSemestre.data;

    if (!semestresActuales[numeroSemestre]) {
      return;
    }

    const nuevosSemestres =
      semestresActuales.map(
        semestre => [...semestre]
      );

    const semestre =
      nuevosSemestres[numeroSemestre];

    moveItemInArray(
      semestre,
      event.previousIndex,
      event.currentIndex
    );

    this.dataSemestre.data = nuevosSemestres;

    this.actualizarTotales();
  }

  // =========================================================
  // RETIRAR ESPACIO DE UN SEMESTRE
  // =========================================================

  removeFromSemester(
    espacio: any,
    numeroSemestre: number
  ): void {
    const semestresActuales =
      this.dataSemestre.data;

    if (!semestresActuales[numeroSemestre]) {
      return;
    }

    const claveEspacio =
      this.obtenerClaveEspacio(espacio);

    const nuevosSemestres =
      semestresActuales.map(
        (semestre, indice) => {
          if (indice !== numeroSemestre) {
            return [...semestre];
          }

          return semestre.filter(
            item =>
              this.obtenerClaveEspacio(item) !==
              claveEspacio
          );
        }
      );

    this.dataSemestre.data = nuevosSemestres;

    this.actualizarEspaciosDisponibles();

    this.actualizarTotales();
  }

  // =========================================================
  // LIMPIAR SEMESTRE
  // =========================================================

  limpiarSemestre(numeroSemestre: number): void {
    const semestresActuales =
      this.dataSemestre.data;

    if (!semestresActuales[numeroSemestre]) {
      return;
    }

    const nuevosSemestres =
      semestresActuales.map(
        (semestre, indice) => {
          if (indice === numeroSemestre) {
            return [];
          }

          return [...semestre];
        }
      );

    this.dataSemestre.data = nuevosSemestres;

    this.actualizarEspaciosDisponibles();

    this.actualizarTotales();
  }

  // =========================================================
  // TIPO DE MATERIA
  // =========================================================

  /**
   * Devuelve el código del tipo asignado al espacio.
   */
  obtenerTipoMateria(espacio: any): string {
    return espacio?.tipo_materia_str ?? '—';
  }

  // =========================================================
  // CÁLCULO DE TOTALES
  // =========================================================

  /**
   * Calcula créditos, horas y cantidad de materias
   * agrupadas por código de tipo de materia.
   */
  calcularTotal(semestre: any[]): any {
    const total = {
      ...this.formatototal
    };

    semestre.forEach(espacio => {
      total.creditos += Number(
        espacio.creditos ?? 0
      );

      total.htd += Number(
        espacio.htd ?? 0
      );

      total.htc += Number(
        espacio.htc ?? 0
      );

      total.hta += Number(
        espacio.hta ?? 0
      );

      const tipo = String(
        espacio.tipo_materia_str ?? ''
      ).trim().toUpperCase();

      switch (tipo) {
        case 'O':
          total.O += 1;
          break;

        case 'OB':
          total.OB += 1;
          break;

        case 'E':
          total.E += 1;
          break;

        case 'EE':
          total.EE += 1;
          break;
      }
    });

    return total;
  }

  private actualizarTotales(): void {
    const semestres = this.dataSemestre.data;

    const totalesPorSemestre =
      semestres.map(
        semestre => [
          this.calcularTotal(semestre)
        ]
      );

    this.dataSemestreTotal.set(
      totalesPorSemestre
    );

    const todosLosEspacios = semestres.flat();

    this.dataSemestreTotalTotal.data = [
      this.calcularTotal(todosLosEspacios)
    ];
  }

  totalMateriasAsignadas(): number {
    return this.dataSemestre.data.reduce(
      (total, semestre) =>
        total + semestre.length,
      0
    );
  }

  // =========================================================
  // MOSTRAR NOMBRES DE PRERREQUISITOS
  // =========================================================

  /**
   * Convierte los IDs guardados en EspaciosRequeridos
   * en los nombres de los espacios académicos.
   */
  obtenerEspaciosRequeridos(espacio: any): string {
    const ids = espacio?.EspaciosRequeridos?.Id;

    if (
      !ids ||
      ids === 'NA' ||
      (Array.isArray(ids) && ids.length === 0)
    ) {
      return 'Ninguno';
    }

    const idsRequeridos = Array.isArray(ids)
      ? ids.map(
          (id: any) => String(id)
        )
      : [String(ids)];

    const todosLosEspacios =
      this.dataSemestre.data.flat();

    const nombres = idsRequeridos.map(id => {
      const requerido = todosLosEspacios.find(
        item =>
          this.obtenerIdEspacio(item) === id
      );

      if (!requerido) {
        return id;
      }

      return `${requerido.codigo ?? ''} - ${requerido.nombre ?? ''}`;
    });

    return nombres.join(', ');
  }

  // =========================================================
  // CONSTRUIR DISTRIBUCIÓN DE SEMESTRES
  // =========================================================

  /**
   * Construye el objeto que se serializará en
   * EspaciosSemestreDistribucion.
   *
   * Cada espacio contiene:
   * - Id
   * - OrdenTabla
   * - tipo_materia_id
   * - tipo_materia_str
   * - EspaciosRequeridos
   */
  obtenerDistribucionSemestres(): any {
    const resultado: any = {};

    this.dataSemestre.data.forEach(
      (semestre, indiceSemestre) => {
        const nombreSemestre =
          `semestre_${indiceSemestre + 1}`;

        resultado[nombreSemestre] = {
          espacios_academicos: semestre.map(
            (espacio, indiceEspacio) => {
              const idsRequeridos =
                espacio?.EspaciosRequeridos?.Id;

              const espaciosRequeridos =
                Array.isArray(idsRequeridos)
                  ? [
                      ...new Set(
                        idsRequeridos
                          .map(
                            (id: any) =>
                              String(id).trim()
                          )
                          .filter(
                            (id: string) =>
                              id !== ''
                          )
                      )
                    ]
                  : [];

              return {
                [`espacio_${indiceEspacio + 1}`]: {
                  Id: this.obtenerIdEspacio(espacio),

                  OrdenTabla: indiceEspacio + 1,

                  tipo_materia_id: Number(
                    espacio.tipo_materia_id
                  ),

                  tipo_materia_str: String(
                    espacio.tipo_materia_str ?? ''
                  ).trim().toUpperCase(),

                  EspaciosRequeridos: {
                    Id: espaciosRequeridos.length > 0
                      ? espaciosRequeridos
                      : 'NA'
                  }
                }
              };
            }
          )
        };
      }
    );

    console.log(
      'Distribución de semestres construida:',
      resultado
    );

    return resultado;
  }

  // =========================================================
  // RESUMEN DEL PLAN
  // =========================================================

  private construirResumenPlanEstudios(): any {
    const todosLosEspacios =
      this.dataSemestre.data.flat();

    const total =
      this.calcularTotal(todosLosEspacios);

    const numeroSemestres =
      this.dataSemestre.data.filter(
        semestre => semestre.length > 0
      ).length;

    return {
      nombre: 'TOTAL',

      creditos: total.creditos,

      htd: total.htd,

      htc: total.htc,

      hta: total.hta,

      O: total.O,

      OB: total.OB,

      E: total.E,

      EE: total.EE,

      numero_semestres: numeroSemestres
    };
  }

  // =========================================================
  // CONSTRUIR ACTUALIZACIÓN DEL PLAN
  // =========================================================

  private construirActualizacionPlanEstudio(): any {
    const planCreado = this.planEstudioCreado();

    if (!planCreado?.Id) {
      throw new Error(
        'No existe un plan de estudios creado para actualizar.'
      );
    }

    const distribucion =
      this.obtenerDistribucionSemestres();

    const resumen =
      this.construirResumenPlanEstudios();

    const planActualizado = {
      ...planCreado,

      EspaciosSemestreDistribucion:
        JSON.stringify(distribucion),

      ResumenPlanEstudios:
        JSON.stringify(resumen),

      FechaModificacion:
        new Date().toISOString()
    };

    console.log(
      'Distribución de materias:',
      distribucion
    );

    console.log(
      'Resumen del plan:',
      resumen
    );

    console.log(
      'Objeto completo para el PUT:',
      planActualizado
    );

    return planActualizado;
  }

  // =========================================================
  // GUARDAR DISTRIBUCIÓN DEL PLAN
  // =========================================================

  async guardarDistribucionPlan(): Promise<void> {
    if (this.loading()) return;

    const planCreado = this.planEstudioCreado();

    if (!planCreado?.Id) {
      await this.popUpManager.showErrorAlert(
        'No se encontró el plan de estudios que se desea actualizar.'
      );

      return;
    }

    if (this.dataSemestre.data.length === 0) {
      await this.popUpManager.showErrorAlert(
        'No se ha inicializado la distribución de semestres.'
      );

      return;
    }

    const espaciosAsignados =
      this.dataSemestre.data.flat();

    const tiposPermitidos: CodigoTipoMateria[] = [
      'OB',
      'O',
      'EE',
      'E'
    ];

    const espaciosSinTipo =
      espaciosAsignados.filter(espacio => {
        const id = Number(
          espacio.tipo_materia_id
        );

        const codigo = String(
          espacio.tipo_materia_str ?? ''
        ).trim().toUpperCase();

        return (
          !Number.isSafeInteger(id) ||
          id <= 0 ||
          !tiposPermitidos.includes(
            codigo as CodigoTipoMateria
          )
        );
      });

    if (espaciosSinTipo.length > 0) {
      await this.popUpManager.showErrorAlert(
        'Hay espacios académicos sin tipo de materia asignado. Verifica la distribución antes de guardar.'
      );

      return;
    }

    const result = await this.popUpManager.showPopUpGeneric(
      this.translate.instant('plan_estudios.plan_estudios'),
      '¿Está seguro de guardar los espacios académicos asignados a los semestres?',
      MODALS.INFO,
      true
    );

    if (!result.isConfirmed) return;

    this.loading.set(true);

    try {
      const planEstudioBody =
        this.construirActualizacionPlanEstudio();

      const respuesta: any = await firstValueFrom(
        this.planEstudiosService.put(
          'plan_estudio/',
          planEstudioBody
        )
      );

      console.log(
        'Respuesta del PUT del plan de estudios:',
        respuesta
      );

      this.planEstudioCreado.set(
        planEstudioBody
      );

      await this.popUpManager.showInfoToast(
        'La distribución de espacios académicos se guardó correctamente.'
      );

    } catch (error) {
      console.error(
        'Error guardando la distribución del plan:',
        error
      );

      await this.popUpManager.showErrorAlert(
        'No fue posible guardar la distribución de espacios académicos.'
      );

    } finally {
      this.loading.set(false);
    }
  }

  // =========================================================
  // LIMPIAR FORMULARIO
  // =========================================================

  limpiar(): void {
    this.formGroupPlanEstudio.reset();

    this.proyecto_id.set(null);

    this.proyectoSeleccionado.set(null);

    const formulario = this.formPlanEstudio();

    if (formulario) {
      formulario['subnivel'].opciones = [];

      formulario['proyectoCurricular'].opciones = [];

      formulario['codigoProyecto'].valor = null;

      formulario['planPorCiclos'].valor = 'No';
    }

    this.formGroupPlanEstudio.patchValue({
      planPorCiclos: 'No'
    });

    this.formGroupPlanEstudio.markAsPristine();

    this.formGroupPlanEstudio.markAsUntouched();
  }

  // =========================================================
  // CERRAR DIÁLOGO
  // =========================================================

  cancelar(): void {
    this.dialogRef.close(false);
  }

}
