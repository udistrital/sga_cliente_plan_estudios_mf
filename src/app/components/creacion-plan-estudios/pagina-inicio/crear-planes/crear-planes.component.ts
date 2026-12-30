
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

import {
  SeleccionTipoEspacioDialogComponent
} from './seleccion-tipo-espacio-dialog/seleccion-tipo-espacio-dialog.component';

// =========================================================
// INTERFACES
// =========================================================

interface CrearPlanesDialogData {
  proyectos: any[];
  estados_aprobacion: any[];

  esEdicion?: boolean;
  origen?: 'tabla' | 'espacios-academicos' | 'nuevo';
  planEstudio?: any | null;
  proyectoSeleccionado?: any | null;
}

interface ElectivaExtrinseca {
  id: string;
  creditos: number;
}

interface Rama {
  id: string;
  nombre: string;
  creditos: number;
  tipo: number;
  materias: string[];
  materiasDetalle: any[];
  semestre: number;
  ramaOrigenId?: string | null;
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

  private readonly CLAVE_CONTEXTO_ESPACIO =
  'sga_contexto_crear_espacio_academico';

  private readonly CLAVE_RESULTADO_ESPACIO =
  'sga_resultado_espacio_academico';
  
  // =======================================================
  // SERVICIOS
  // =======================================================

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

  

  // =======================================================
  // FORMULARIO
  // =======================================================

  readonly formPlanEstudio = signal<FormParams | null>(null);

  formGroupPlanEstudio = new FormGroup({});

  readonly proyectoSeleccionado = signal<any | null>(null);

  // =======================================================
  // INFORMACIÓN PARAMÉTRICA
  // =======================================================

  readonly niveles = signal<any[]>([]);

  readonly proyectos = signal<any[]>([]);

  readonly estadosAprobacionPlan = signal<any[]>([]);

  readonly planEstudioCreado = signal<any | null>(null);

  readonly planEstudioConsultado = signal<any | null>(null);

  readonly proyecto_id = signal<number | null>(null);

  // =======================================================
  // ESPACIOS ACADÉMICOS
  // =======================================================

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

  // =======================================================
  // TIPOS DE MATERIA
  // =======================================================

  readonly clasesEspaciosAcademicos = signal<any[]>([]);

  readonly espacioSeleccionado = signal<any | null>(null);

  readonly tipoMateriaSeleccionado = signal<any | null>(null);

  // =======================================================
  // SEMESTRES
  // =======================================================

  readonly dataSemestre =
    new MatTableDataSource<any[]>([]);

  readonly dataSemestreTotal = signal<any[][]>([]);

  readonly dataSemestreTotalTotal =
    new MatTableDataSource<any>([]);

  readonly punteroSemestrePlan = signal(0);

  // =======================================================
  // ELECTIVAS EXTRÍNSECAS
  // =======================================================

  readonly mostrarFormularioElectiva = signal(false);

  readonly creditosElectiva = signal<number | null>(null);

  readonly electivasExtrinsecasPorSemestre =
    signal<ElectivaExtrinseca[][]>([]);

  // =======================================================
  // RAMAS - ELECTIVAS INTRÍNSECAS
  // =======================================================

  readonly mostrarFormularioRama = signal(false);

  readonly nombreRama = signal('');

  readonly creditosRama = signal<number | null>(null);

  readonly filtroMateriasRama = signal('');

  readonly materiasSeleccionadasRama = signal<string[]>([]);

  readonly ramasPorSemestreData = signal<Rama[][]>([]);

  readonly modoRama = signal<'nueva' | 'continuar'>('nueva');

  readonly ramaContinuaSeleccionada = signal<string | null>(null);

  readonly nombreRamaContinuidad = signal('');

  // =======================================================
  // ESTADO DEL COMPONENTE
  // =======================================================

  readonly loading = signal(false);

  readonly enEdicionPlanEstudio = signal(true);

  readonly modoCreacion = signal(true);

  readonly numSemestresCompletado = signal(false);

  readonly habilitadoGenerarPlan = signal(false);

  // =======================================================
  // DOCUMENTOS
  // =======================================================

  readonly idsDocumentosSoporte = signal<number[]>([]);

  // =======================================================
  // COLUMNAS DE TABLAS
  // =======================================================

  displayedColumnsEspaciosAcademicos: string[] = [
    '#',
    'codigo',
    'nombre',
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

  // =======================================================
  // TOTALES
  // =======================================================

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

  // =======================================================
  // INICIALIZACIÓN
  // =======================================================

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

      if (this.data?.esEdicion) {
        await this.cargarDatosPlanEdicion();
      }

    } catch (error) {
      console.error('Error inicializando formulario:', error);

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
    const proyectos = this.data?.proyectos;

    this.proyectos.set(
      Array.isArray(proyectos) ? proyectos : []
    );
  }

  private cargarEstadosAprobacionRecibidos(): void {
    const estados = this.data?.estados_aprobacion;

    this.estadosAprobacionPlan.set(
      Array.isArray(estados) ? estados : []
    );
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

    if (!niveles.length) {
      throw new Error('No se encontraron niveles de formación.');
    }

    return niveles;
  }

  private crearFormulario(formulario: FormParams): void {
    const copia =
      UtilidadesService.hardCopy(formulario) as FormParams;

    copia['nivel'].opciones = this.niveles().filter(
      nivel => nivel.NivelFormacionPadreId === null
    );

    copia['subnivel'].opciones = [];
    copia['proyectoCurricular'].opciones = [];

    this.formPlanEstudio.set(copia);
  }

  // =======================================================
  // FORMULARIO DINÁMICO
  // =======================================================

  cambioEn(event: any): void {
    if (!event) return;

    if (event.nivel) {
      const idNivel = Number(event.nivel.Id);

      if (Number.isFinite(idNivel)) {
        this.actualizarOpcionesPorNivel(idNivel);
      }

      return;
    }

    if (event.subnivel) {
      const idSubnivel = Number(event.subnivel.Id);
      const idNivel = this.proyecto_id();

      if (
        !Number.isFinite(idSubnivel) ||
        idNivel === null
      ) {
        return;
      }

      this.actualizarProyectosFormulario(
        this.filtrarProyectos(idNivel, idSubnivel)
      );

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
      const nivel = proyecto.NivelFormacionId;

      if (!nivel) return false;

      if (idSubnivel !== null && idSubnivel !== undefined) {
        return Number(nivel.Id) === idSubnivel;
      }

      const nivelPrincipal =
        nivel.NivelFormacionPadreId?.Id ?? nivel.Id;

      return Number(nivelPrincipal) === idNivel;
    });
  }

  private actualizarOpcionesPorNivel(idNivel: number): void {
    const formulario = this.formPlanEstudio();

    if (!formulario) return;

    this.proyecto_id.set(idNivel);

    formulario['subnivel'].opciones =
      this.filtrarSubniveles(idNivel);

    formulario['proyectoCurricular'].opciones =
      this.filtrarProyectos(idNivel);
  }

  private actualizarProyectosFormulario(
    proyectos: any[]
  ): void {
    const formulario = this.formPlanEstudio();

    if (!formulario) return;

    formulario['proyectoCurricular'].opciones = proyectos;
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

  // =======================================================
  // DOCUMENTOS
  // =======================================================

  async cargarArchivos(archivos: any[]): Promise<number[]> {
    if (!Array.isArray(archivos) || !archivos.length) {
      return [];
    }

    const respuesta: any = await firstValueFrom(
      this.gestorDocumentalService.uploadFiles(archivos)
    );

    const documentos = Array.isArray(respuesta)
      ? respuesta
      : Array.isArray(respuesta?.Data)
        ? respuesta.Data
        : [];

    return documentos.map((documento: any) => {
      const id = documento?.res?.Id ?? documento?.Id;

      if (id === undefined || id === null) {
        throw new Error(
          'Nuxeo no devolvió el identificador del documento.'
        );
      }

      return Number(id);
    });
  }

  private prepararArchivos(): any[] {
    const formulario = this.formPlanEstudio();

    if (!formulario) {
      throw new Error('No se encontró el formulario.');
    }

    const archivos = formulario['soportes']?.archivosLocal ?? [];

    return archivos
      .filter((archivo: any) => !archivo.err)
      .map((archivo: any) => {
        const file: File = archivo.file;

        if (!(file instanceof File)) {
          throw new Error('Uno de los archivos no es válido.');
        }

        return {
          IdDocumento: 72,
          nombre: file.name.split('.')[0],
          descripcion: 'Soporte Plan de Estudios',
          metadatos: {},
          file
        };
      });
  }

  // =======================================================
  // CREAR PLAN
  // =======================================================

  async guardar(stepper: MatStepper): Promise<void> {
    if (this.loading()) return;

    this.formGroupPlanEstudio.markAllAsTouched();
    this.formGroupPlanEstudio.updateValueAndValidity();

    if (this.formGroupPlanEstudio.invalid) {
      await this.popUpManager.showErrorAlert(
        'Debes completar correctamente todos los campos obligatorios.'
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

    const confirmacion =
      await this.popUpManager.showPopUpGeneric(
        this.translate.instant('plan_estudios.plan_estudios'),
        this.translate.instant('plan_estudios.seguro_crear'),
        MODALS.INFO,
        true
      );

    if (!confirmacion.isConfirmed) return;

    this.loading.set(true);

    try {
      let ids = this.idsDocumentosSoporte();

      if (!ids.length) {
        const archivos = this.prepararArchivos();

        if (archivos.length) {
          ids = await this.cargarArchivos(archivos);
          this.idsDocumentosSoporte.set(ids);
        }
      }

      let plan = this.planEstudioCreado();

      if (!plan) {
        plan = await this.crearPlanEstudio();
      }

      await this.cargarVistaEspaciosAcademicos(
        Number(proyecto.Id),
        numeroSemestres,
        stepper
      );

    } catch (error) {
      console.error('Error creando el plan:', error);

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
    return JSON.stringify({
      [nameField]: idsArchivos ?? []
    });
  }

  private obtenerValoresFormulario(): any {
    return this.formGroupPlanEstudio.getRawValue();
  }

  private construirPlanEstudio(): any {
    const valores = this.obtenerValoresFormulario();
    const proyecto = valores.proyectoCurricular;

    if (!proyecto?.Id) {
      throw new Error('No se seleccionó un proyecto curricular.');
    }

    const estadoEdicion = this.estadosAprobacionPlan().find(
      estado => estado.CodigoAbreviacion === 'ED'
    );

    if (!estadoEdicion) {
      throw new Error(
        'No se encontró el estado de aprobación En Edición.'
      );
    }

    return {
      Nombre: String(valores.nombrePlanEstudio ?? '').trim(),
      CodigoAbreaviacion: '',
      Codigo: String(valores.codigoPlanEstudio ?? ''),
      ProyectoAcademicoId: Number(proyecto.Id),
      TotalCreditos: Number(valores.totalCreditosPrograma),
      NumeroSemestres: Number(valores.numeroSemestres),
      NumeroResolucion: Number(valores.numeroResolucion),
      AnoResolucion: Number(valores.anioResolucion),
      EspaciosSemestreDistribucion: '',
      ResumenPlanEstudios: '',
      SoporteDocumental: this.prepareIds2Stringify(
        this.idsDocumentosSoporte(),
        'SoporteDocumental'
      ),
      Observacion: '',
      RevisorId: 0,
      RevisorRol: '',
      Activo: true,
      EsPlanEstudioPadre: false,
      EstadoAprobacionId: estadoEdicion
    };
  }

  private async crearPlanEstudio(): Promise<any> {
    const body = this.construirPlanEstudio();

    const respuesta: any = await firstValueFrom(
      this.planEstudiosService.post('plan_estudio/', body)
    );

    const plan = respuesta?.Data;

    if (!plan?.Id) {
      throw new Error(
        'El backend no devolvió el ID del plan creado.'
      );
    }

    this.planEstudioCreado.set(plan);

    return plan;
  }

  // =======================================================
  // CARGAR VISTA DE ESPACIOS
  // =======================================================

  private async cargarVistaEspaciosAcademicos(
    idProyecto: number,
    numeroSemestres: number,
    stepper: MatStepper
  ): Promise<void> {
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
      console.error('Error cargando espacios:', error);

      await this.popUpManager.showErrorAlert(
        'No fue posible consultar los espacios académicos o los tipos de materia.'
      );

      throw error;
    }
  }

  // =======================================================
  // CONSULTAR ESPACIOS ACADÉMICOS
  // =======================================================

  private async consultarEspaciosAcademicos(
    idProyecto: number
  ): Promise<any[]> {
    if (!Number.isSafeInteger(idProyecto) || idProyecto <= 0) {
      throw new Error('El ID del proyecto no es válido.');
    }

    const respuesta: any = await firstValueFrom(
      this.espaciosService.get(
        `espacio-academico?query=proyecto_academico_id:${idProyecto}`
      )
    );

    const espacios = Array.isArray(respuesta)
      ? respuesta
      : Array.isArray(respuesta?.Data)
        ? respuesta.Data
        : [];

    const normalizados = espacios.map(
      (espacio: any) => this.normalizarEspacio(espacio)
    );

    this.ListEspacios.set(normalizados);

    this.actualizarEspaciosDisponibles();

    return normalizados;
  }

  private normalizarHora(valor: any): number | null {
    if (
      valor === null ||
      valor === undefined ||
      String(valor).trim() === ''
    ) {
      return null;
    }

    const numero = Number(valor);

    return Number.isFinite(numero) ? numero : null;
  }

  private obtenerValorHora(
    distribucion: any,
    mayuscula: string,
    minuscula: string,
    espacio: any
  ): any {
    if (
      distribucion &&
      Object.prototype.hasOwnProperty.call(distribucion, mayuscula)
    ) {
      return distribucion[mayuscula];
    }

    if (
      distribucion &&
      Object.prototype.hasOwnProperty.call(distribucion, minuscula)
    ) {
      return distribucion[minuscula];
    }

    if (
      espacio &&
      Object.prototype.hasOwnProperty.call(espacio, minuscula)
    ) {
      return espacio[minuscula];
    }

    return null;
  }

  private normalizarEspacio(espacio: any): any {
    const distribucion = espacio?.distribucion_horas ?? {};

    return {
      ...espacio,
      Id: String(
        espacio?._id ??
        espacio?.Id ??
        espacio?.id ??
        ''
      ),
      codigo: espacio?.codigo ?? '',
      codigo_abreviacion: espacio?.codigo_abreviacion ?? '',
      nombre: espacio?.nombre ?? 'Sin nombre',
      creditos: Number(espacio?.creditos ?? 0),
      htd: this.normalizarHora(
        this.obtenerValorHora(distribucion, 'HTD', 'htd', espacio)
      ),
      htc: this.normalizarHora(
        this.obtenerValorHora(distribucion, 'HTC', 'htc', espacio)
      ),
      hta: this.normalizarHora(
        this.obtenerValorHora(distribucion, 'HTA', 'hta', espacio)
      ),
      tipo_materia_id: null,
      tipo_materia_str: null,
      EspaciosRequeridos: { Id: 'NA' },
      ENFQ_TEO: Number(distribucion?.ENFQ_TEO ?? 0),
      ENFQ_PRAC: Number(distribucion?.ENFQ_PRAC ?? 0),
      ENFQ_TEOPRAC: Number(distribucion?.ENFQ_TEOPRAC ?? 0)
    };
  }

  // =======================================================
  // CONSULTAR TIPOS DE MATERIA
  // =======================================================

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
      .filter((tipo: any) =>
        Number.isSafeInteger(tipo.Id) &&
        tipo.Id > 0 &&
        ['OB', 'O', 'EE', 'E'].includes(tipo.CodigoAbreviacion)
      );

    if (!tipos.length) {
      throw new Error('No se encontraron tipos de materia.');
    }

    this.clasesEspaciosAcademicos.set(tipos);

    return tipos;
  }

  // =======================================================
  // INICIALIZAR SEMESTRES
  // =======================================================

  private inicializarSemestres(cantidad: number): void {
    this.dataSemestre.data = Array.from(
      { length: cantidad },
      () => []
    );

    this.electivasExtrinsecasPorSemestre.set(
      Array.from({ length: cantidad }, () => [])
    );

    this.ramasPorSemestreData.set(
      Array.from({ length: cantidad }, () => [])
    );

    this.punteroSemestrePlan.set(0);
    this.numSemestresCompletado.set(true);

    this.espacioSeleccionado.set(null);
    this.tipoMateriaSeleccionado.set(null);

    this.cancelarElectivaExtrinseca();
    this.cancelarRama();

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

    this.espacioSeleccionado.set(null);
    this.tipoMateriaSeleccionado.set(null);

    this.cancelarRama();
    this.cancelarElectivaExtrinseca();
  }

  // =======================================================
  // ELECTIVAS EXTRÍNSECAS
  // =======================================================

  agregarElectivaExtrinseca(): void {
    const indice = this.punteroSemestrePlan();

    if (
      indice < 0 ||
      indice >= this.dataSemestre.data.length
    ) {
      return;
    }

    this.creditosElectiva.set(null);
    this.mostrarFormularioElectiva.set(true);
  }

  cambiarCreditosElectiva(event: Event | number | string): void {
    const valor = typeof event === 'number' || typeof event === 'string'
      ? String(event)
      : (event.target as HTMLInputElement)?.value ?? '';

    if (!valor.trim()) {
      this.creditosElectiva.set(null);
      return;
    }

    const creditos = Number(valor);

    this.creditosElectiva.set(
      Number.isFinite(creditos) ? creditos : null
    );
  }

  cancelarElectivaExtrinseca(): void {
    this.creditosElectiva.set(null);
    this.mostrarFormularioElectiva.set(false);
  }

  mensajeErrorCreditosElectiva(): string {
    const creditos = this.creditosElectiva();

    if (creditos === null) {
      return 'Debes ingresar los créditos.';
    }

    if (!Number.isFinite(creditos)) {
      return 'Ingresa un número válido.';
    }

    if (creditos <= 0) {
      return 'Los créditos deben ser mayores que cero.';
    }

    if (!Number.isInteger(creditos)) {
      return 'Los créditos deben ser enteros.';
    }

    return '';
  }

  esElectivaValida(): boolean {
    return this.mensajeErrorCreditosElectiva() === '';
  }

  async confirmarElectivaExtrinseca(): Promise<void> {
    const indice = this.punteroSemestrePlan();
    const creditos = this.creditosElectiva();

    if (
      indice < 0 ||
      indice >= this.dataSemestre.data.length
    ) {
      return;
    }

    if (!this.esElectivaValida()) {
      await this.popUpManager.showErrorAlert(
        this.mensajeErrorCreditosElectiva()
      );
      return;
    }

    const nuevasElectivas =
      this.electivasExtrinsecasPorSemestre().map(
        electivas => [...electivas]
      );

    const id = `ee-${indice}-${Date.now()}`;

    nuevasElectivas[indice].push({
      id,
      creditos: Number(creditos)
    });

    this.electivasExtrinsecasPorSemestre.set(
      nuevasElectivas
    );

    const fila = {
      Id: id,
      _esElectivaExtrinseca: true,
      nombre: 'Electiva extrínseca',
      codigo: '',
      codigo_abreviacion: '',
      tipo_materia_id: null,
      tipo_materia_str: 'EE',
      tipo_espacio: 'Electivo extrínseco',
      creditos: Number(creditos),
      htd: null,
      htc: null,
      hta: null,
      EspaciosRequeridos: null
    };

    const semestres = this.dataSemestre.data.map(
      semestre => [...semestre]
    );

    semestres[indice].unshift(fila);

    this.dataSemestre.data = semestres;

    this.cancelarElectivaExtrinseca();

    this.actualizarEspaciosDisponibles();
    this.actualizarTotales();

    await this.popUpManager.showInfoToast(
      'La electiva extrínseca se agregó correctamente.'
    );
  }

  private obtenerIdTipoElectivaExtrinseca(): number {
    const tipo = this.clasesEspaciosAcademicos().find(
      item => item.CodigoAbreviacion === 'EE'
    );

    const id = Number(tipo?.Id);

    if (!Number.isSafeInteger(id) || id <= 0) {
      throw new Error('No se encontró el tipo EE.');
    }

    return id;
  }

  // =======================================================
  // RAMAS - ELECTIVAS INTRÍNSECAS
  // =======================================================

  crearRama(): void {
    this.limpiarFormularioRama();
    this.mostrarFormularioRama.set(true);
  }

  ramasPorSemestre(numero?: number): Rama[] {
    const indice = numero ?? this.punteroSemestrePlan();

    return this.ramasPorSemestreData()[indice] ?? [];
  }

  ramasAnterioresDisponibles(): Rama[] {
    const indiceActual = this.punteroSemestrePlan();

    if (indiceActual <= 0) {
      return [];
    }

    const anteriores = this.ramasPorSemestreData()
      .slice(0, indiceActual)
      .flat();

    const continuadasEnActual = new Set(
      this.ramasPorSemestre()
        .map(rama => rama.ramaOrigenId)
        .filter((id): id is string => !!id)
    );

    return anteriores.filter(
      rama => !continuadasEnActual.has(rama.id)
    );
  }

  cambiarModoRama(modo: any): void {
    const valor = String(modo ?? '').toLowerCase();

    this.modoRama.set(
      valor.includes('continu') ? 'continuar' : 'nueva'
    );

    this.ramaContinuaSeleccionada.set(null);
    this.nombreRamaContinuidad.set('');
    this.nombreRama.set('');
    this.creditosRama.set(null);
    this.materiasSeleccionadasRama.set([]);
    this.filtroMateriasRama.set('');
  }

  seleccionarContinuidadRama(valor: any): void {
    const id = typeof valor === 'object'
      ? String(valor?.id ?? valor?.Id ?? '')
      : String(valor ?? '');

    const rama = this.ramasAnterioresDisponibles().find(
      item => item.id === id
    );

    if (!rama) {
      this.ramaContinuaSeleccionada.set(null);
      this.nombreRamaContinuidad.set('');
      this.creditosRama.set(null);
      this.materiasSeleccionadasRama.set([]);
      return;
    }

    this.ramaContinuaSeleccionada.set(rama.id);

    const nombreBase = this.obtenerNombreBaseRama(rama.nombre);

    this.nombreRamaContinuidad.set(
      this.generarNombreContinuidad(
        nombreBase,
        this.contarContinuidades(nombreBase) + 1
      )
    );

    this.nombreRama.set(this.nombreRamaContinuidad());

    this.creditosRama.set(rama.creditos);

    this.materiasSeleccionadasRama.set(
      [...rama.materias]
    );
  }

  cambiarNombreRama(event: Event | string): void {
    const valor = typeof event === 'string'
      ? event
      : (event.target as HTMLInputElement)?.value ?? '';

    this.nombreRama.set(valor);

    if (this.modoRama() === 'continuar') {
      this.nombreRamaContinuidad.set(valor);
    }
  }

  cambiarCreditosRama(event: Event | number | string): void {
    const valor = typeof event === 'number' || typeof event === 'string'
      ? String(event)
      : (event.target as HTMLInputElement)?.value ?? '';

    if (!valor.trim()) {
      this.creditosRama.set(null);
      this.materiasSeleccionadasRama.set([]);
      return;
    }

    const creditos = Number(valor);

    this.creditosRama.set(
      Number.isFinite(creditos) ? creditos : null
    );

    const idsDisponibles = new Set(
      this.materiasDisponiblesRama().map(
        materia => this.obtenerIdEspacio(materia)
      )
    );

    this.materiasSeleccionadasRama.set(
      this.materiasSeleccionadasRama().filter(
        id => idsDisponibles.has(id)
      )
    );
  }

  materiasDisponiblesRama(): any[] {
    const creditos = this.creditosRama();

    if (
      creditos === null ||
      !Number.isFinite(creditos) ||
      creditos <= 0
    ) {
      return [];
    }

    const indice = this.punteroSemestrePlan();

    const idsAsignados = new Set(
      this.dataSemestre.data
        .slice(0, indice + 1)
        .flat()
        .filter(espacio => !espacio?._esElectivaExtrinseca)
        .map(espacio => this.obtenerIdEspacio(espacio))
    );

    const idsUsadosEnOtrasRamas = new Set(
      this.ramasPorSemestre()
        .filter(
          rama => rama.id !== this.ramaContinuaSeleccionada()
        )
        .flatMap(rama => rama.materias)
    );

    const filtro = this.filtroMateriasRama()
      .trim()
      .toLowerCase();

    return this.ListEspacios().filter(espacio => {
      const id = this.obtenerIdEspacio(espacio);

      const mismoCredito =
        Number(espacio.creditos) === Number(creditos);

      const noAsignada = !idsAsignados.has(id);

      const noUsadaEnOtraRama =
        !idsUsadosEnOtrasRamas.has(id);

      const coincideFiltro =
        !filtro ||
        String(espacio.codigo ?? '')
          .toLowerCase()
          .includes(filtro) ||
        String(espacio.nombre ?? '')
          .toLowerCase()
          .includes(filtro);

      return (
        id !== '' &&
        mismoCredito &&
        noAsignada &&
        noUsadaEnOtraRama &&
        coincideFiltro
      );
    });
  }

  filtrarMateriasRama(event: Event | string): void {
    const valor = typeof event === 'string'
      ? event
      : (event.target as HTMLInputElement)?.value ?? '';

    this.filtroMateriasRama.set(valor);
  }

  esMateriaSeleccionadaRama(materia: any): boolean {
    const id = typeof materia === 'object'
      ? this.obtenerIdEspacio(materia)
      : String(materia);

    return this.materiasSeleccionadasRama().includes(id);
  }

  toggleMateriaRama(materia: any, seleccionado?: boolean): void {
    const id = typeof materia === 'object'
      ? this.obtenerIdEspacio(materia)
      : String(materia);

    if (!id) return;

    const seleccionadas = this.materiasSeleccionadasRama();

    if (seleccionado !== undefined) {
      if (seleccionado && !seleccionadas.includes(id)) {
        this.materiasSeleccionadasRama.set([
          ...seleccionadas,
          id
        ]);
      } else if (!seleccionado) {
        this.materiasSeleccionadasRama.set(
          seleccionadas.filter(item => item !== id)
        );
      }

      return;
    }

    if (seleccionadas.includes(id)) {
      this.materiasSeleccionadasRama.set(
        seleccionadas.filter(item => item !== id)
      );
    } else {
      this.materiasSeleccionadasRama.set([
        ...seleccionadas,
        id
      ]);
    }
  }

  esConfiguracionRamaValida(): boolean {
    const creditos = this.creditosRama();

    if (
      creditos === null ||
      !Number.isInteger(creditos) ||
      creditos <= 0
    ) {
      return false;
    }

    if (this.modoRama() === 'continuar') {
      return !!this.ramaContinuaSeleccionada();
    }

    return true;
  }

  esRamaValida(): boolean {
    const nombre = this.nombreRama().trim();
    const creditos = this.creditosRama();

    if (!nombre) return false;

    if (
      creditos === null ||
      !Number.isInteger(creditos) ||
      creditos <= 0
    ) {
      return false;
    }

    if (this.materiasSeleccionadasRama().length === 0) {
      return false;
    }

    if (
      this.modoRama() === 'continuar' &&
      !this.ramaContinuaSeleccionada()
    ) {
      return false;
    }

    const idsDisponibles = new Set(
      this.materiasDisponiblesRama().map(
        materia => this.obtenerIdEspacio(materia)
      )
    );

    return this.materiasSeleccionadasRama().every(
      id => idsDisponibles.has(id)
    );
  }
  private obtenerMateriasDetalle(ids: string[]): any[] {
    return ids
      .map(id => {
        const espacio = this.ListEspacios().find(
          materia => this.obtenerIdEspacio(materia) === String(id)
        );

        if (!espacio) return null;

        return {
          ...espacio,
          Id: this.obtenerIdEspacio(espacio),
          codigo: espacio.codigo ?? '',
          nombre: espacio.nombre ?? 'Sin nombre',
          creditos: Number(espacio.creditos ?? 0)
        };
      })
      .filter((materia): materia is any => materia !== null);
  }

  async confirmarRama(): Promise<void> {
  if (!this.esRamaValida()) {
    await this.popUpManager.showErrorAlert(
      'Completa la información de la rama y selecciona al menos una materia con los créditos correspondientes.'
    );
    return;
  }

  const indice = this.punteroSemestrePlan();

  const tipo = this.obtenerIdTipoElectivaIntrinseca();

  const materias = [...this.materiasSeleccionadasRama()];

  const materiasDetalle = this.obtenerMateriasDetalle(materias);

  if (materiasDetalle.length !== materias.length) {
    await this.popUpManager.showErrorAlert(
      'No fue posible recuperar el detalle de todas las materias seleccionadas.'
    );
    return;
  }

  const ramaOrigenId =
    this.modoRama() === 'continuar'
      ? this.ramaContinuaSeleccionada()
      : null;

  const nuevaRama: Rama = {
    id: `rama-${indice}-${Date.now()}`,
    nombre: this.nombreRama().trim(),
    creditos: Number(this.creditosRama()),
    tipo,
    materias,
    materiasDetalle,
    semestre: indice + 1,
    ramaOrigenId
  };

  const ramasActuales = this.ramasPorSemestreData().map(
    ramas => [...ramas]
  );

  if (!ramasActuales[indice]) {
    ramasActuales[indice] = [];
  }

  ramasActuales[indice].push(nuevaRama);

  this.ramasPorSemestreData.set(ramasActuales);

  this.cancelarRama();
  this.actualizarTotales();

  await this.popUpManager.showInfoToast(
    'La rama se agregó correctamente al semestre.'
  );
}

  eliminarRama(rama: Rama | string, numero?: number): void {
    const id = typeof rama === 'string'
      ? rama
      : rama?.id;

    if (!id) return;

    // Si el HTML envía el semestre, se utiliza ese índice.
    // Si no, se utiliza el semestre seleccionado.
    const indice = numero ?? this.punteroSemestrePlan();

    const ramasActuales = this.ramasPorSemestreData().map(
      ramas => [...ramas]
    );

    if (!ramasActuales[indice]) return;

    ramasActuales[indice] = ramasActuales[indice].filter(
      item => item.id !== id
    );

    this.ramasPorSemestreData.set(ramasActuales);

    this.actualizarTotales();
  }

  cancelarRama(): void {
    this.limpiarFormularioRama();
    this.mostrarFormularioRama.set(false);
  }

  private limpiarFormularioRama(): void {
    this.nombreRama.set('');
    this.creditosRama.set(null);
    this.filtroMateriasRama.set('');
    this.materiasSeleccionadasRama.set([]);
    this.ramaContinuaSeleccionada.set(null);
    this.nombreRamaContinuidad.set('');
    this.modoRama.set('nueva');
  }

  private obtenerIdTipoElectivaIntrinseca(): number {
    const tipo = this.clasesEspaciosAcademicos().find(
      item =>
        String(item.CodigoAbreviacion ?? '')
          .trim()
          .toUpperCase() === 'E'
    );

    const id = Number(tipo?.Id);

    if (!Number.isSafeInteger(id) || id <= 0) {
      throw new Error(
        'No se encontró el parámetro correspondiente a la electiva intrínseca.'
      );
    }

    return id;
  }

  private obtenerNombreBaseRama(nombre: string): string {
    return String(nombre ?? '')
      .replace(/\s+(I|II|III|IV|V|VI|VII|VIII|IX|X)$/i, '')
      .trim();
  }

  private contarContinuidades(nombreBase: string): number {
    const nombreNormalizado = nombreBase.toLowerCase();

    return this.ramasPorSemestreData()
      .flat()
      .filter(rama =>
        this.obtenerNombreBaseRama(rama.nombre).toLowerCase() ===
        nombreNormalizado
      )
      .length;
  }

  private generarNombreContinuidad(
    nombre: string,
    numero: number
  ): string {
    const romanos: Record<number, string> = {
      1: 'I',
      2: 'II',
      3: 'III',
      4: 'IV',
      5: 'V',
      6: 'VI',
      7: 'VII',
      8: 'VIII',
      9: 'IX',
      10: 'X'
    };

    const romano = romanos[numero] ?? String(numero);

    return `${nombre} ${romano}`;
  }

  // =======================================================
  // IDENTIFICACIÓN DE ESPACIOS
  // =======================================================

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

    if (id) return `id:${id}`;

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

  // =======================================================
  // ESPACIOS DISPONIBLES
  // =======================================================

  private actualizarEspaciosDisponibles(): void {
    const asignados = new Set(
      this.dataSemestre.data
        .flat()
        .filter(espacio => !espacio?._esElectivaExtrinseca)
        .map(espacio => this.obtenerClaveEspacio(espacio))
    );

    const disponibles = this.ListEspacios().filter(
      espacio =>
        !asignados.has(this.obtenerClaveEspacio(espacio))
    );

    this.dataEspaciosAcademicos.data = disponibles;

    this.dataEspaciosAcademicos.filter =
      this.filtroEspacios().trim().toLowerCase();

    this.dataEspaciosAcademicos.paginator?.firstPage();
  }

  aplicarFiltro(event: Event): void {
    const valor = (event.target as HTMLInputElement).value;

    this.filtroEspacios.set(valor);

    this.dataEspaciosAcademicos.filter =
      valor.trim().toLowerCase();

    this.dataEspaciosAcademicos.paginator?.firstPage();
  }

  // =======================================================
  // SELECCIONAR ESPACIO
  // =======================================================

  async seleccionarEspacio(espacio: any | null): Promise<void> {
    if (!espacio) {
      this.espacioSeleccionado.set(null);
      this.tipoMateriaSeleccionado.set(null);
      return;
    }

    this.espacioSeleccionado.set(espacio);
    this.tipoMateriaSeleccionado.set(null);

    const dialogRef = this.dialog.open(
      SeleccionTipoEspacioDialogComponent,
      {
        width: '600px',
        maxWidth: '95vw',
        disableClose: true,
        autoFocus: false,
        data: {
          espacio,
          tipos: this.clasesEspaciosAcademicos()
        }
      }
    );

    const seleccionado: any | null =
      await firstValueFrom(dialogRef.afterClosed());

    if (!seleccionado) {
      this.espacioSeleccionado.set(null);
      return;
    }

    const tipo = this.clasesEspaciosAcademicos().find(
      item => Number(item.Id) === Number(seleccionado.Id)
    );

    if (!tipo) {
      this.espacioSeleccionado.set(null);

      await this.popUpManager.showErrorAlert(
        'El tipo seleccionado no pertenece al catálogo.'
      );

      return;
    }

    this.tipoMateriaSeleccionado.set(tipo);

    await this.agregarEspacioSeleccionado();
  }

  async agregarEspacioSeleccionado(): Promise<void> {
    const espacio = this.espacioSeleccionado();
    const tipo = this.tipoMateriaSeleccionado();

    if (!espacio || !tipo) {
      await this.popUpManager.showErrorAlert(
        'Debes seleccionar el espacio académico y su tipo.'
      );
      return;
    }

    const tipoId = Number(tipo.Id);

    const codigo = String(
      tipo.CodigoAbreviacion ?? ''
    ).trim().toUpperCase();

    if (
      !Number.isSafeInteger(tipoId) ||
      tipoId <= 0 ||
      !['OB', 'O', 'EE', 'E'].includes(codigo)
    ) {
      await this.popUpManager.showErrorAlert(
        'El tipo de materia seleccionado no es válido.'
      );
      return;
    }

    const espacioConTipo = {
      ...espacio,
      tipo_materia_id: tipoId,
      tipo_materia_str: codigo
    };

    this.espacioSeleccionado.set(null);
    this.tipoMateriaSeleccionado.set(null);

    await this.continuarFlujoPrerrequisitos(
      espacioConTipo
    );
  }

  // =======================================================
  // PRERREQUISITOS
  // =======================================================

  private async continuarFlujoPrerrequisitos(
    espacio: any
  ): Promise<void> {
    const destino = this.punteroSemestrePlan();

    if (
      destino < 0 ||
      destino >= this.dataSemestre.data.length
    ) {
      return;
    }

    if (destino === 0) {
      this.agregarEspacioAlSemestre(espacio, destino, []);
      return;
    }

    const materiasDisponibles =
      this.obtenerMateriasSemestresAnteriores(destino);

    const dialogRef = this.dialog.open(
      PrerrequisitosDialogComponent,
      {
        width: '900px',
        maxWidth: '95vw',
        maxHeight: '90vh',
        disableClose: true,
        data: {
          materia: `${espacio.codigo ?? ''} - ${espacio.nombre ?? ''}`,
          semestreDestino: destino + 1,
          materiasDisponibles
        }
      }
    );

    const resultado: PrerrequisitosDialogResult | null =
      await firstValueFrom(dialogRef.afterClosed());

    if (!resultado) return;

    this.agregarEspacioAlSemestre(
      espacio,
      destino,
      resultado.tienePrerequisitos ? resultado.ids : []
    );
  }

  private obtenerMateriasSemestresAnteriores(
    semestreDestino: number
  ): MateriaPrerequisito[] {
    const materias: MateriaPrerequisito[] = [];

    this.dataSemestre.data
      .slice(0, semestreDestino)
      .forEach((semestre, indice) => {
        semestre.forEach(espacio => {
          if (espacio?._esElectivaExtrinseca) return;

          const id = this.obtenerIdEspacio(espacio);

          if (!id || materias.some(item => item.id === id)) {
            return;
          }

          materias.push({
            id,
            codigo: espacio.codigo ?? '',
            nombre: espacio.nombre ?? 'Sin nombre',
            semestre: indice + 1
          });
        });
      });

    return materias;
  }

  private agregarEspacioAlSemestre(
    espacio: any,
    indice: number,
    idsPrerequisitos: string[]
  ): void {
    const semestre = this.dataSemestre.data[indice];

    if (!semestre) return;

    const clave = this.obtenerClaveEspacio(espacio);

    const yaAsignado = this.dataSemestre.data
      .flat()
      .some(
        item =>
          !item?._esElectivaExtrinseca &&
          this.obtenerClaveEspacio(item) === clave
      );

    if (yaAsignado) {
      this.actualizarEspaciosDisponibles();
      return;
    }

    const idsPermitidos = new Set(
      this.obtenerMateriasSemestresAnteriores(indice)
        .map(materia => materia.id)
    );

    const idsValidos = [
      ...new Set(
        (idsPrerequisitos ?? [])
          .map(id => String(id).trim())
          .filter(id => id && idsPermitidos.has(id))
      )
    ];

    const nuevo = {
      ...espacio,
      tipo_materia_id: Number(espacio.tipo_materia_id),
      tipo_materia_str: String(
        espacio.tipo_materia_str ?? ''
      ).toUpperCase(),
      EspaciosRequeridos: {
        Id: idsValidos.length ? idsValidos : 'NA'
      }
    };

    const nuevos = this.dataSemestre.data.map(
      items => [...items]
    );

    nuevos[indice].push(nuevo);

    this.dataSemestre.data = nuevos;

    this.actualizarEspaciosDisponibles();
    this.actualizarTotales();
  }

  // =======================================================
  // EDICIÓN DE HORAS
  // =======================================================

  editarHoras(espacio: any, numeroSemestre: number): void {
    if (!espacio || espacio._esElectivaExtrinseca) return;

    const semestre = this.dataSemestre.data[numeroSemestre];

    if (!semestre?.some(item => item === espacio)) return;

    const existeEdicion = this.dataSemestre.data
      .flat()
      .some(item => item !== espacio && item?._editandoHoras);

    if (existeEdicion) return;

    espacio._htdTemporal =
      espacio.htd === null || espacio.htd === undefined
        ? 0
        : Number(espacio.htd);

    espacio._htcTemporal =
      espacio.htc === null || espacio.htc === undefined
        ? 0
        : Number(espacio.htc);

    espacio._editandoHoras = true;

    this.dataSemestre.data = this.dataSemestre.data.map(
      items => [...items]
    );
  }

  obtenerHorasPorDistribuir(espacio: any): number {
    const creditos = Number(espacio?.creditos ?? 0);

    const hta =
      espacio?.hta === null ||
      espacio?.hta === undefined ||
      String(espacio.hta).trim() === ''
        ? 0
        : Number(espacio.hta);

    if (
      !Number.isFinite(creditos) ||
      !Number.isFinite(hta)
    ) {
      return 0;
    }

    return Number((creditos * 3 - hta).toFixed(2));
  }

  async guardarHoras(
    espacio: any,
    numeroSemestre: number
  ): Promise<void> {
    if (!espacio || espacio._esElectivaExtrinseca) return;

    const semestre = this.dataSemestre.data[numeroSemestre];

    if (
      !semestre?.some(
        item =>
          item === espacio ||
          (!!espacio.Id && item.Id === espacio.Id)
      )
    ) {
      return;
    }

    if (!espacio._editandoHoras) return;

    const htd = Number(espacio._htdTemporal);
    const htc = Number(espacio._htcTemporal);
    const creditos = Number(espacio.creditos);

    const hta =
      espacio.hta === null ||
      espacio.hta === undefined ||
      String(espacio.hta).trim() === ''
        ? 0
        : Number(espacio.hta);

    if (!Number.isFinite(creditos) || creditos <= 0) {
      await this.popUpManager.showErrorAlert(
        'El espacio académico no tiene créditos válidos.'
      );
      return;
    }

    if (!Number.isFinite(htd) || htd < 0) {
      await this.popUpManager.showErrorAlert(
        'HTD debe ser un número válido mayor o igual a cero.'
      );
      return;
    }

    if (!Number.isFinite(htc) || htc < 0) {
      await this.popUpManager.showErrorAlert(
        'HTC debe ser un número válido mayor o igual a cero.'
      );
      return;
    }

    if (!Number.isFinite(hta) || hta < 0) {
      await this.popUpManager.showErrorAlert(
        'HTA contiene un valor inválido.'
      );
      return;
    }

    const requerido = creditos * 3;
    const distribuido = htd + htc + hta;

    if (Math.abs(requerido - distribuido) > 0.000001) {
      await this.popUpManager.showErrorAlert(
        `Para ${creditos} créditos se requieren ${requerido} horas. HTD + HTC deben sumar ${requerido - hta} horas. Actualmente suman ${htd + htc}.`
      );
      return;
    }

    espacio.htd = htd;
    espacio.htc = htc;

    delete espacio._htdTemporal;
    delete espacio._htcTemporal;

    espacio._editandoHoras = false;

    this.dataSemestre.data = this.dataSemestre.data.map(
      items => [...items]
    );

    this.actualizarTotales();

    await this.popUpManager.showInfoToast(
      'Las horas se actualizaron correctamente.'
    );
  }

  cancelarEdicionHoras(espacio: any): void {
    if (!espacio) return;

    delete espacio._htdTemporal;
    delete espacio._htcTemporal;

    espacio._editandoHoras = false;

    this.dataSemestre.data = this.dataSemestre.data.map(
      items => [...items]
    );
  }

  private validarDistribucionHoras(): {
    valido: boolean;
    mensaje: string;
    espacio?: any;
  } {
    const espacios = this.dataSemestre.data
      .flat()
      .filter(item => !item?._esElectivaExtrinseca);

    for (const espacio of espacios) {
      if (espacio._editandoHoras) {
        return {
          valido: false,
          mensaje: `Debes guardar o cancelar la edición de "${espacio.nombre}".`,
          espacio
        };
      }

      const creditos = Number(espacio.creditos);
      const htd = this.normalizarHora(espacio.htd);
      const htc = this.normalizarHora(espacio.htc);
      const hta = this.normalizarHora(espacio.hta);

      if (!Number.isFinite(creditos) || creditos <= 0) {
        return {
          valido: false,
          mensaje: `El espacio "${espacio.nombre}" no tiene créditos válidos.`,
          espacio
        };
      }

      if (htd === null || htc === null) {
        return {
          valido: false,
          mensaje: `El espacio "${espacio.nombre}" tiene HTD o HTC sin configurar.`,
          espacio
        };
      }

      if (
        htd < 0 ||
        htc < 0 ||
        (hta !== null && hta < 0)
      ) {
        return {
          valido: false,
          mensaje: `El espacio "${espacio.nombre}" tiene horas negativas.`,
          espacio
        };
      }

      const requerido = creditos * 3;
      const distribuido = htd + htc + (hta ?? 0);

      if (Math.abs(requerido - distribuido) > 0.000001) {
        return {
          valido: false,
          mensaje:
            `El espacio "${espacio.nombre}" no cumple la distribución de horas. ` +
            `Requiere ${requerido} horas y actualmente suma ${distribuido}.`,
          espacio
        };
      }
    }

    return { valido: true, mensaje: '' };
  }

  // =======================================================
  // REORDENAR ESPACIOS
  // =======================================================

  reordenarEspacios(
    event: CdkDragDrop<any[]>,
    numeroSemestre: number
  ): void {
    if (event.previousIndex === event.currentIndex) return;

    const nuevos = this.dataSemestre.data.map(
      semestre => [...semestre]
    );

    const semestre = nuevos[numeroSemestre];

    if (!semestre) return;

    moveItemInArray(
      semestre,
      event.previousIndex,
      event.currentIndex
    );

    this.dataSemestre.data = nuevos;

    this.actualizarTotales();
  }

  // =======================================================
  // RETIRAR ESPACIO
  // =======================================================

  removeFromSemester(
    espacio: any,
    numeroSemestre: number
  ): void {
    const actuales = this.dataSemestre.data;

    if (!actuales[numeroSemestre]) return;

    const idEspacio = this.obtenerIdEspacio(espacio);

    const nuevos = actuales.map((semestre, indice) => {
      if (indice !== numeroSemestre) return [...semestre];

      return semestre.filter(
        item =>
          this.obtenerIdEspacio(item) !== idEspacio
      );
    });

    if (espacio?._esElectivaExtrinseca) {
      const electivas = this.electivasExtrinsecasPorSemestre()
        .map((items, indice) => {
          if (indice !== numeroSemestre) return [...items];

          return items.filter(
            item => item.id !== String(espacio.Id)
          );
        });

      this.electivasExtrinsecasPorSemestre.set(electivas);
    }

    this.dataSemestre.data = nuevos;

    this.actualizarEspaciosDisponibles();
    this.actualizarTotales();
  }

  // =======================================================
  // LIMPIAR SEMESTRE
  // =======================================================

  limpiarSemestre(numeroSemestre: number): void {
    if (!this.dataSemestre.data[numeroSemestre]) return;

    this.dataSemestre.data = this.dataSemestre.data.map(
      (semestre, indice) =>
        indice === numeroSemestre ? [] : [...semestre]
    );

    this.electivasExtrinsecasPorSemestre.set(
      this.electivasExtrinsecasPorSemestre().map(
        (items, indice) =>
          indice === numeroSemestre ? [] : [...items]
      )
    );

    this.ramasPorSemestreData.set(
      this.ramasPorSemestreData().map(
        (items, indice) =>
          indice === numeroSemestre ? [] : [...items]
      )
    );

    this.cancelarElectivaExtrinseca();
    this.cancelarRama();

    this.actualizarEspaciosDisponibles();
    this.actualizarTotales();
  }

  // =======================================================
  // TIPO DE MATERIA
  // =======================================================

  obtenerTipoMateria(espacio: any): string {
    if (espacio?._esElectivaExtrinseca) {
      return 'Electivo extrínseco';
    }

    return espacio?.tipo_materia_str ?? '—';
  }

  // =======================================================
  // TOTALES
  // =======================================================

  calcularTotal(
    semestre: any[],
    electivasExtrinsecas: ElectivaExtrinseca[] = [],
    ramas: Rama[] = []
  ): any {
    const total = { ...this.formatototal };

    semestre.forEach(espacio => {
      if (espacio?._esElectivaExtrinseca) return;

      total.creditos += Number(espacio.creditos ?? 0);
      total.htd += Number(espacio.htd ?? 0);
      total.htc += Number(espacio.htc ?? 0);
      total.hta += Number(espacio.hta ?? 0);

      const tipo = String(
        espacio.tipo_materia_str ?? ''
      ).trim().toUpperCase();

      switch (tipo) {
        case 'O':
          total.O++;
          break;
        case 'OB':
          total.OB++;
          break;
        case 'E':
          total.E++;
          break;
        case 'EE':
          total.EE++;
          break;
      }
    });

    electivasExtrinsecas.forEach(electiva => {
      total.creditos += Number(electiva.creditos ?? 0);
      total.EE++;
    });

    // Las materias asociadas a una rama son alternativas.
    // Se contabilizan los créditos de la rama una sola vez.
    ramas.forEach(rama => {
      total.creditos += Number(rama.creditos ?? 0);
      total.E++;
    });

    return total;
  }

  private actualizarTotales(): void {
    const semestres = this.dataSemestre.data;
    const electivas = this.electivasExtrinsecasPorSemestre();
    const ramas = this.ramasPorSemestreData();

    const totales = semestres.map((semestre, indice) => [
      this.calcularTotal(
        semestre,
        electivas[indice] ?? [],
        ramas[indice] ?? []
      )
    ]);

    this.dataSemestreTotal.set(totales);

    this.dataSemestreTotalTotal.data = [
      this.calcularTotal(
        semestres.flat(),
        electivas.flat(),
        ramas.flat()
      )
    ];
  }

  totalMateriasAsignadas(): number {
    return this.dataSemestre.data.reduce(
      (total, semestre) => total + semestre.length,
      0
    );
  }

  // =======================================================
  // PRERREQUISITOS: MOSTRAR NOMBRES
  // =======================================================

  obtenerEspaciosRequeridos(espacio: any): string {
    if (espacio?._esElectivaExtrinseca) return '';

    const ids = espacio?.EspaciosRequeridos?.Id;

    if (
      !ids ||
      ids === 'NA' ||
      (Array.isArray(ids) && ids.length === 0)
    ) {
      return 'Ninguno';
    }

    const lista = Array.isArray(ids)
      ? ids.map((id: any) => String(id))
      : [String(ids)];

    const espacios = this.dataSemestre.data.flat();

    return lista.map(id => {
      const requerido = espacios.find(
        item =>
          !item?._esElectivaExtrinseca &&
          this.obtenerIdEspacio(item) === id
      );

      return requerido
        ? `${requerido.codigo ?? ''} - ${requerido.nombre ?? ''}`
        : id;
    }).join(', ');
  }

  // =======================================================
  // DISTRIBUCIÓN DE SEMESTRES
  // =======================================================

  obtenerDistribucionSemestres(): any {
    const resultado: any = {};

    const electivasPorSemestre =
      this.electivasExtrinsecasPorSemestre();

    const ramasPorSemestre =
      this.ramasPorSemestreData();

    const existenElectivas =
      electivasPorSemestre.some(items => items.length > 0);

    const idTipoEE = existenElectivas
      ? this.obtenerIdTipoElectivaExtrinseca()
      : null;

    const existenRamas =
      ramasPorSemestre.some(items => items.length > 0);

    const idTipoRama = existenRamas
      ? this.obtenerIdTipoElectivaIntrinseca()
      : null;

    this.dataSemestre.data.forEach((semestre, indice) => {
      const nombreSemestre = `semestre${indice + 1}`;

      const espacios = semestre.filter(
        espacio => !espacio?._esElectivaExtrinseca
      );

      const electivas = electivasPorSemestre[indice] ?? [];
      const ramas = ramasPorSemestre[indice] ?? [];

      resultado[nombreSemestre] = {
        espacios_academicos: espacios.map(
          (espacio, posicion) => {
            const ids = espacio?.EspaciosRequeridos?.Id;

            const requeridos = Array.isArray(ids)
              ? [
                  ...new Set(
                    ids
                      .map((id: any) => String(id).trim())
                      .filter((id: string) => id !== '')
                  )
                ]
              : [];

            const hta =
              espacio.hta === null ||
              espacio.hta === undefined ||
              String(espacio.hta).trim() === ''
                ? null
                : Number(espacio.hta);

            return {
              [`espacio_${posicion + 1}`]: {
                Id: this.obtenerIdEspacio(espacio),
                OrdenTabla: posicion + 1,
                tipo_materia_id: Number(espacio.tipo_materia_id),
                tipo_materia_str: String(
                  espacio.tipo_materia_str ?? ''
                ).trim().toUpperCase(),
                EspaciosRequeridos: {
                  Id: requeridos.length ? requeridos : 'NA'
                },
                Horas: {
                  htd: Number(espacio.htd),
                  hta,
                  htc: Number(espacio.htc)
                }
              }
            };
          }
        ),

        electivas_extrinsecas: electivas.map(
          (electiva, posicion) => ({
            [`electiva_${posicion + 1}`]: {
              creditos: Number(electiva.creditos),
              tipo: idTipoEE
            }
          })
        ),

        ramas: ramas.map(rama => ({
          id: rama.id,
          nombre: rama.nombre,
          creditos: Number(rama.creditos),
          tipo: idTipoRama,
          semestre: rama.semestre,
          ramaOrigenId: rama.ramaOrigenId ?? null,
          materias: [...rama.materias]
        }))
      };
    });

    console.log(
      'Distribución de semestres:',
      resultado
    );

    return resultado;
  }

  // =======================================================
  // RESUMEN DEL PLAN
  // =======================================================

  private construirResumenPlanEstudios(): any {
    const espacios = this.dataSemestre.data.flat();

    const electivas =
      this.electivasExtrinsecasPorSemestre().flat();

    const ramas =
      this.ramasPorSemestreData().flat();

    const total = this.calcularTotal(
      espacios,
      electivas,
      ramas
    );

    const cantidadSemestres = this.dataSemestre.data.filter(
      (semestre, indice) => {
        const tieneEspacios = semestre.some(
          espacio => !espacio?._esElectivaExtrinseca
        );

        const tieneElectivas =
          (this.electivasExtrinsecasPorSemestre()[indice] ?? [])
            .length > 0;

        const tieneRamas =
          (this.ramasPorSemestreData()[indice] ?? [])
            .length > 0;

        return tieneEspacios || tieneElectivas || tieneRamas;
      }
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
      numero_semestres: cantidadSemestres
    };
  }

  // =======================================================
  // ACTUALIZAR PLAN
  // =======================================================

  private construirActualizacionPlanEstudio(): any {
    const plan = this.planEstudioCreado();

    if (!plan?.Id) {
      throw new Error(
        'No existe un plan de estudios para actualizar.'
      );
    }

    return {
      ...plan,
      EspaciosSemestreDistribucion: JSON.stringify(
        this.obtenerDistribucionSemestres()
      ),
      ResumenPlanEstudios: JSON.stringify(
        this.construirResumenPlanEstudios()
      ),
      FechaModificacion: new Date().toISOString()
    };
  }

  // =======================================================
  // VALIDACIONES DE RAMAS
  // =======================================================

  private validarRamas(): {
    valido: boolean;
    mensaje: string;
  } {
    const ramasPorSemestre = this.ramasPorSemestreData();

    const idsRamas = new Set<string>();

    for (let indice = 0; indice < ramasPorSemestre.length; indice++) {
      const ramas = ramasPorSemestre[indice];

      for (const rama of ramas) {
        if (!rama.nombre?.trim()) {
          return {
            valido: false,
            mensaje: 'Existe una rama sin nombre.'
          };
        }

        if (
          !Number.isInteger(Number(rama.creditos)) ||
          Number(rama.creditos) <= 0
        ) {
          return {
            valido: false,
            mensaje: `La rama "${rama.nombre}" tiene créditos inválidos.`
          };
        }

        if (!Array.isArray(rama.materias) || !rama.materias.length) {
          return {
            valido: false,
            mensaje: `La rama "${rama.nombre}" no tiene materias asociadas.`
          };
        }

        if (idsRamas.has(rama.id)) {
          return {
            valido: false,
            mensaje: `La rama "${rama.nombre}" está duplicada.`
          };
        }

        idsRamas.add(rama.id);

        const materias = rama.materias.map(id =>
          this.ListEspacios().find(
            espacio => this.obtenerIdEspacio(espacio) === id
          )
        );

        if (materias.some(materia => !materia)) {
          return {
            valido: false,
            mensaje: `La rama "${rama.nombre}" contiene materias que no existen en el catálogo consultado.`
          };
        }

        if (
          materias.some(
            materia =>
              Number(materia.creditos) !== Number(rama.creditos)
          )
        ) {
          return {
            valido: false,
            mensaje: `Las materias de la rama "${rama.nombre}" no coinciden con sus créditos.`
          };
        }

        if (rama.ramaOrigenId) {
          const origenExiste = ramasPorSemestre
            .slice(0, indice)
            .flat()
            .some(item => item.id === rama.ramaOrigenId);

          if (!origenExiste) {
            return {
              valido: false,
              mensaje: `No se encontró la rama de origen de "${rama.nombre}".`
            };
          }
        }
      }
    }

    return { valido: true, mensaje: '' };
  }

  // =======================================================
  // GUARDAR DISTRIBUCIÓN
  // =======================================================

  async guardarDistribucionPlan(): Promise<void> {
    if (this.loading()) return;

    const plan = this.planEstudioCreado();

    if (!plan?.Id) {
      await this.popUpManager.showErrorAlert(
        'No se encontró el plan de estudios que se desea actualizar.'
      );
      return;
    }

    if (!this.dataSemestre.data.length) {
      await this.popUpManager.showErrorAlert(
        'No se ha inicializado la distribución de semestres.'
      );
      return;
    }

    const espacios = this.dataSemestre.data
      .flat()
      .filter(espacio => !espacio?._esElectivaExtrinseca);

    const tiposInvalidos = espacios.filter(espacio => {
      const id = Number(espacio.tipo_materia_id);

      const codigo = String(
        espacio.tipo_materia_str ?? ''
      ).trim().toUpperCase();

      return (
        !Number.isSafeInteger(id) ||
        id <= 0 ||
        !['OB', 'O', 'EE', 'E'].includes(codigo)
      );
    });

    if (tiposInvalidos.length) {
      await this.popUpManager.showErrorAlert(
        'Hay espacios académicos sin tipo de materia válido.'
      );
      return;
    }

    const validacionHoras = this.validarDistribucionHoras();

    if (!validacionHoras.valido) {
      await this.popUpManager.showErrorAlert(
        validacionHoras.mensaje
      );
      return;
    }

    const electivas =
      this.electivasExtrinsecasPorSemestre().flat();

    if (
      electivas.some(
        item =>
          !Number.isInteger(Number(item.creditos)) ||
          Number(item.creditos) <= 0
      )
    ) {
      await this.popUpManager.showErrorAlert(
        'Hay electivas extrínsecas con créditos inválidos.'
      );
      return;
    }

    const validacionRamas = this.validarRamas();

    if (!validacionRamas.valido) {
      await this.popUpManager.showErrorAlert(
        validacionRamas.mensaje
      );
      return;
    }

    try {
      if (electivas.length) {
        this.obtenerIdTipoElectivaExtrinseca();
      }

      if (this.ramasPorSemestreData().flat().length) {
        this.obtenerIdTipoElectivaIntrinseca();
      }

    } catch (error) {
      console.error(error);

      await this.popUpManager.showErrorAlert(
        'No se encontraron los parámetros de tipo requeridos para guardar las electivas o ramas.'
      );
      return;
    }

    const confirmacion =
      await this.popUpManager.showPopUpGeneric(
        this.translate.instant('plan_estudios.plan_estudios'),
        '¿Está seguro de guardar los espacios académicos, ramas y electivas asignadas a los semestres?',
        MODALS.INFO,
        true
      );

    if (!confirmacion.isConfirmed) return;

    this.loading.set(true);

    try {
      const body = this.construirActualizacionPlanEstudio();

      const respuesta: any = await firstValueFrom(
        this.planEstudiosService.put(
          'plan_estudio/',
          body
        )
      );

      console.log(
        'Respuesta del guardado del plan:',
        respuesta
      );

      this.planEstudioCreado.set(
        respuesta?.Data ?? body
      );

      await this.popUpManager.showInfoToast(
        'La distribución del plan de estudios se guardó correctamente.'
      );

    } catch (error) {
      console.error(
        'Error guardando la distribución:',
        error
      );

      await this.popUpManager.showErrorAlert(
        'No fue posible guardar la distribución del plan de estudios.'
      );

    } finally {
      this.loading.set(false);
    }
  }

  // =======================================================
  // LIMPIAR FORMULARIO
  // =======================================================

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

    this.cancelarRama();
    this.cancelarElectivaExtrinseca();
  }

  // =======================================================
  // CERRAR DIÁLOGO
  // =======================================================

  cancelar(): void {
    this.dialogRef.close(false);
  }

  async crearEspacioAcademico(): Promise<void> {
    if (this.loading()) return;

    const plan = this.planEstudioCreado();
    const proyecto = this.proyectoSeleccionado();

    if (!plan?.Id) {
      await this.popUpManager.showErrorAlert(
        'Primero debes crear el plan de estudios.'
      );
      return;
    }

    if (!proyecto?.Id) {
      await this.popUpManager.showErrorAlert(
        'No se encontró el proyecto curricular seleccionado.'
      );
      return;
    }

    const returnUrl =
      window.location.pathname +
      window.location.search +
      window.location.hash;

    const contexto = {
      origen: 'planes-estudio',
      accion: 'crear-espacio-academico',
      planEstudioId: Number(plan.Id),
      proyectoCurricularId: Number(proyecto.Id),
      returnUrl,
      fechaCreacion: new Date().toISOString()
    };

    try {
      sessionStorage.setItem(
        this.CLAVE_CONTEXTO_ESPACIO,
        JSON.stringify(contexto)
      );

      const rutaMicroclienteB =
        '/espacios-academicos/formulario/crear/0';

      console.log('Contexto guardado:', contexto);
      console.log('Navegando a:', rutaMicroclienteB);

      window.location.assign(
        `${rutaMicroclienteB}?origen=planes-estudio&accion=crear`
      );

    } catch (error) {
      console.error(
        'Error preparando la navegación al microcliente B:',
        error
      );

      await this.popUpManager.showErrorAlert(
        'No fue posible iniciar la creación del espacio académico.'
      );
    }
  }

  private async cargarDatosPlanEdicion(): Promise<void> {
    const plan = this.data?.planEstudio;
    const proyecto = this.data?.proyectoSeleccionado;

    if (!plan) {
      console.error('No se recibió el objeto completo del plan.');
      return;
    }

    if (!proyecto) {
      console.error('No se recibió el proyecto curricular.');
      return;
    }

    this.planEstudioCreado.set(plan);
    this.planEstudioConsultado.set(plan);
    this.proyectoSeleccionado.set(proyecto);

    // Obtener nivel y subnivel.
    const nivelProyecto = proyecto.NivelFormacionId;

    const idNivelPrincipal = Number(
      nivelProyecto?.NivelFormacionPadreId?.Id ??
      nivelProyecto?.Id
    );

    const idSubnivel = Number(nivelProyecto?.Id);

    this.proyecto_id.set(idNivelPrincipal);

    // Preparar opciones.
    const formulario = this.formPlanEstudio();

    if (!formulario) return;

    formulario['nivel'].opciones =
      this.niveles().filter(
        nivel => nivel.NivelFormacionPadreId === null
      );

    formulario['subnivel'].opciones =
      this.filtrarSubniveles(idNivelPrincipal);

    formulario['proyectoCurricular'].opciones =
      this.filtrarProyectos(idNivelPrincipal, idSubnivel);

    // Seleccionar valores.
    const nivelSeleccionado = this.niveles().find(
      nivel => Number(nivel.Id) === idNivelPrincipal
    );

    const subnivelSeleccionado = this.niveles().find(
      nivel => Number(nivel.Id) === idSubnivel
    );

    const valoresFormulario = {
      nivel: nivelSeleccionado ?? null,
      subnivel: subnivelSeleccionado ?? null,
      proyectoCurricular: proyecto,

      nombrePlanEstudio: plan.Nombre ?? '',
      codigoPlanEstudio: plan.Codigo ?? '',
      totalCreditosPrograma: plan.TotalCreditos ?? 0,
      numeroSemestres: plan.NumeroSemestres ?? 0,
      numeroResolucion: plan.NumeroResolucion ?? '',
      anioResolucion: plan.AnoResolucion ?? ''
    };

    Object.entries(valoresFormulario).forEach(
      ([campo, valor]) => {
        if (formulario[campo]) {
          formulario[campo].valor = valor;
        }
      }
    );

    formulario['codigoProyecto'].valor = proyecto.Id;
    formulario['planPorCiclos'].valor = 'No';

    // Mantener información auxiliar del proyecto.
    this.seleccionarProyectoCurricular(proyecto);

    // Recuperar soportes únicamente cuando es edición.
    const idsDocumentos = this.obtenerIdsSoporteDocumental(
      plan.SoporteDocumental
    );

    this.idsDocumentosSoporte.set(idsDocumentos);

    let documentos: any[] = [];

    if (idsDocumentos.length > 0) {
      documentos = await this.cargarSoportesDocumentales(
        plan.SoporteDocumental
      );
    }

    // Construir una nueva referencia del campo.
    const soportesActualizados = {
      ...formulario['soportes'],
      valor: documentos
        .map(documento => documento.nombre)
        .join(', '),
      archivosLinea: documentos,
      archivosLocal: [],
      archivosDelete: [],
      validaArchivos: {
        errTipo: false,
        errTam: false
      }
    };

    // Nueva referencia para activar ngOnChanges del formulario dinámico.
    this.formPlanEstudio.set({
      ...formulario,
      soportes: soportesActualizados
    });

    console.log('Plan cargado en edición:', plan);
    console.log('IDs documentales:', idsDocumentos);
    console.log('Documentos visualizados:', documentos);
  }

  private obtenerIdsSoporteDocumental(
    soporteDocumental: any
  ): number[] {

    try {
      let soporte = soporteDocumental;

      if (typeof soporte === 'string') {
        soporte = JSON.parse(soporte);
      }

      const ids = soporte?.SoporteDocumental;

      if (!Array.isArray(ids)) {
        return [];
      }

      return [
        ...new Set(
          ids
            .map((id: any) => Number(id))
            .filter(
              (id: number) =>
                Number.isSafeInteger(id) && id > 0
            )
        )
      ];

    } catch (error) {
      console.error(
        'Error interpretando SoporteDocumental:',
        error
      );

      return [];
    }
  }

  private async cargarSoportesDocumentales(
  soporteDocumental: any
): Promise<any[]> {

  const ids = this.obtenerIdsSoporteDocumental(
    soporteDocumental
  );

  if (!ids.length) {
    return [];
  }

  const resultados = await Promise.all(
    ids.map(async id => {
      try {
        const respuesta: any = await firstValueFrom(
          this.gestorDocumentalService.getManyFiles(
            `?query=id:${id}`
          )
        );

        const documentos = Array.isArray(respuesta)
          ? respuesta
          : Array.isArray(respuesta?.Data)
            ? respuesta.Data
            : [];

        return documentos;

      } catch (error) {
        console.error(
          `Error consultando el documento ${id}:`,
          error
        );

        return [];
      }
    })
  );

  const documentos = resultados
    .flat()
    .filter(documento => documento && documento.Id);

  return documentos.map(documento => {
    const nombreOriginal = String(
      documento.Nombre ?? 'Documento'
    );

    // Separar nombre y extensión para evitar duplicarla en el HTML.
    const tieneExtension = /\.[^/.]+$/.test(nombreOriginal);

    const nombre = tieneExtension
      ? nombreOriginal.replace(/\.[^/.]+$/, '')
      : nombreOriginal;

    const extensionOriginal = tieneExtension
      ? nombreOriginal.match(/\.[^/.]+$/)?.[0]
      : null;

    const tipo = extensionOriginal ??
      (
        String(documento.TipoArchivo ?? '')
          .toLowerCase()
          .replace(/^\./, '') === 'pdf'
          ? '.pdf'
          : ''
      );

    return {
      Id: Number(documento.Id),
      nombre,
      url: documento.Url,
      type: tipo,
      Enlace: documento.Enlace
    };
  });
}
}
