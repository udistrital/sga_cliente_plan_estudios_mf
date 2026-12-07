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
  MatDialogRef
} from '@angular/material/dialog';

import { TranslateService } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';

import { PopUpManager } from 'src/app/managers/popUpManager';
import { UtilidadesService } from 'src/app/services/utilidades.service';
import { MODALS } from 'src/app/models/diccionario';
import { FORM_PLAN_ESTUDIO } from 'src/app/form-plan_estudio';
import { FormParams } from 'src/app/models/define-form-fields';

import { ProyectoAcademicoService } from 'src/app/services/proyecto_academico.service';
import { SgaMidService } from 'src/app/services/sga_mid.service';
import { EspaciosAcademicosService } from 'src/app/services/espacios_academicos.service';
import { NewNuxeoService } from 'src/app/services/new_nuxeo.service';
import { PlanEstudiosService } from 'src/app/services/plan_estudios.service';

interface CrearPlanesDialogData {
  proyectos: any[];
  estados_aprobacion: any[];
}

type CampoTotal =
  | 'creditos'
  | 'htd'
  | 'htc'
  | 'hta'
  | 'OB'
  | 'OC'
  | 'EI'
  | 'EE'
  | 'CP'
  | 'ENFQ_TEO'
  | 'ENFQ_PRAC'
  | 'ENFQ_TEOPRAC';

@Component({
  selector: 'app-crear-planes',
  templateUrl: './crear-planes.component.html',
  styleUrl: './crear-planes.component.scss',
  standalone: false
})
export class CrearPlanesComponent implements OnInit {
  
  private readonly translate = inject(TranslateService);

  private readonly dialogRef =
    inject<MatDialogRef<CrearPlanesComponent>>(MatDialogRef);

  private readonly popUpManager = inject(PopUpManager);

  private readonly projectService = inject(ProyectoAcademicoService);

  private readonly sgaMidService = inject(SgaMidService);
  
  private readonly gestorDocumentalService = inject(NewNuxeoService);

  private readonly planEstudiosService = inject(PlanEstudiosService);

  private readonly espaciosService = inject(EspaciosAcademicosService);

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

  readonly estadosAprobacionPlan  = signal<any[]>([]);
  
  /**
   * Plan de estudios creado en el backend.
   * Conserva el Id para las siguientes operaciones.
   */
  readonly planEstudioCreado = signal<any | null>(null);

  // ---------------------------------------------------------
  // ESPACIOS ACADÉMICOS
  // ---------------------------------------------------------

  /**
   * Catálogo original.
   *
   * Esta lista nunca se filtra ni se modifica al agregar materias.
   * Es la fuente de verdad para reconstruir los disponibles.
   */
  readonly ListEspacios = signal<any[]>([]);

  /**
   * DataSource que alimenta la tabla de disponibles.
   *
   * Solo contiene espacios que no están asignados
   * a ninguno de los semestres.
   */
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
  // SEMESTRES
  // ---------------------------------------------------------

  readonly dataSemestre =
    new MatTableDataSource<any[]>([]);

  readonly dataSemestreTotal = signal<any[][]>([]);

  readonly dataSemestreTotalTotal =
    new MatTableDataSource<any>([]);

  readonly punteroSemestrePlan = signal(0);

  // ---------------------------------------------------------
  // ESTADO
  // ---------------------------------------------------------

  readonly loading = signal(false);

  readonly enEdicionPlanEstudio = signal(true);

  readonly modoCreacion = signal(true);

  readonly numSemestresCompletado = signal(false);

  readonly habilitadoGenerarPlan = signal(false);

  readonly proyecto_id = signal<number | null>(null);

  // ---------------------------------------------------------
  // DOCUMENTOS
  // ---------------------------------------------------------
  /**
   * ids de los documentos creados en nuxeo.
   */
  readonly idsDocumentosSoporte = signal<number[]>([]);


  // ---------------------------------------------------------
  // COLUMNAS
  // ---------------------------------------------------------

  readonly displayedColumnsEspaciosAcademicos = [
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

  readonly displayedColumnsSemestre = [
    'codigo',
    'nombre',
    'creditos',
    'htd',
    'htc',
    'hta',
    'espacios_requeridos',
    'acciones'
  ];
  

  readonly camposTotales: CampoTotal[] = [
    'creditos',
    'htd',
    'htc',
    'hta'
  ];

  readonly formatototal = {
    nombre: 'TOTAL',
    creditos: 0,
    htd: 0,
    htc: 0,
    hta: 0,
    OB: 0,
    OC: 0,
    EI: 0,
    EE: 0,
    CP: 0,
    ENFQ_TEO: 0,
    ENFQ_PRAC: 0,
    ENFQ_TEOPRAC: 0
  };

  // ---------------------------------------------------------
  // INICIALIZACIÓN
  // ---------------------------------------------------------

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

    if (!Array.isArray(respuesta) || respuesta.length === 0) {
      throw new Error(
        'No se encontraron niveles de formación.'
      );
    }

    return respuesta;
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

  // ---------------------------------------------------------
  // CAMBIOS EN LOS CAMPOS DEL FORMULARIO
  // ---------------------------------------------------------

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
      nivel => nivel.NivelFormacionPadreId?.Id === idNivel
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

  // ---------------------------------------------------------
  // AVANZAR A PARAMETRIZACIÓN
  // ---------------------------------------------------------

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
      console.error('Error cargando los documentos:', error);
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

  async guardar(stepper: MatStepper): Promise<void> {

    if (this.loading()) return;

    // ---------------------------------------------------------
    // 1. VALIDAR FORMULARIO
    // ---------------------------------------------------------

    this.formGroupPlanEstudio.markAllAsTouched();
    this.formGroupPlanEstudio.updateValueAndValidity();

    if (this.formGroupPlanEstudio.invalid) {
      await this.popUpManager.showErrorAlert(
        'Debes completar correctamente todos los campos obligatorios antes de continuar.'
      );
      return;
    }

    // ---------------------------------------------------------
    // 2. VALIDAR PROYECTO CURRICULAR
    // ---------------------------------------------------------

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

    // ---------------------------------------------------------
    // 3. VALIDAR NÚMERO DE SEMESTRES
    // ---------------------------------------------------------

    const numeroSemestres = Number(
      this.formGroupPlanEstudio.get('numeroSemestres')?.value
    );

    if (!Number.isInteger(numeroSemestres) || numeroSemestres <= 0) {
      await this.popUpManager.showErrorAlert(
        'Debes indicar una cantidad válida de semestres.'
      );
      return;
    }

    // ---------------------------------------------------------
    // 4. CONFIRMAR OPERACIÓN
    // ---------------------------------------------------------

    const result = await this.popUpManager.showPopUpGeneric(
      this.translate.instant('plan_estudios.plan_estudios'),
      this.translate.instant('plan_estudios.seguro_crear'),
      MODALS.INFO,
      true
    );

    if (!result.isConfirmed) return;

    // ---------------------------------------------------------
    // 5. CARGAR DOCUMENTOS
    // ---------------------------------------------------------
    this.loading.set(true);

    try {

      // ---------------------------------------------------------
      // 5. CARGAR DOCUMENTOS EN NUXEO
      // ---------------------------------------------------------

      let idsDocumentos = this.idsDocumentosSoporte();

      // Evita volver a subir documentos si Nuxeo ya los recibió
      // en un intento anterior.
      if (idsDocumentos.length === 0) {
        const archivos = this.prepararArchivos();
        idsDocumentos = await this.cargarArchivos(archivos);
        this.idsDocumentosSoporte.set(idsDocumentos);
      }

      console.log(
        'IDs de documentos devueltos por Nuxeo:',
        idsDocumentos
      );

      // ---------------------------------------------------------
      // 6. CREAR PLAN DE ESTUDIOS
      // ---------------------------------------------------------

      let planCreado = this.planEstudioCreado();

      // Evita duplicar el plan si ya se creó y posteriormente
      // falló la consulta de espacios académicos.
      if (!planCreado) {
        planCreado = await this.crearPlanEstudio();
      }

      console.log('Plan disponible para continuar:', planCreado);

      // ---------------------------------------------------------
      // 7. CONSULTAR ESPACIOS Y AVANZAR
      // ---------------------------------------------------------

      await this.cargarVistaEspaciosAcademicos(
        Number(proyecto.Id),
        numeroSemestres,
        stepper
      );

    } catch (error) {

      console.error('Error durante la creación del plan:', error);

      await this.popUpManager.showErrorAlert(
        'No fue posible crear el plan de estudios. Verifica la información e inténtalo nuevamente.'
      );

    } finally {
      this.loading.set(false);
    }
  }

  prepareIds2Stringify(idsArchivos: number[], nameField: string): string {
      const result: any = {};
      result[nameField] = idsArchivos ?? [];
      return JSON.stringify(result);
    }

  private obtenerValoresFormulario(): any {
    if (!this.formGroupPlanEstudio) {
      throw new Error('El formulario todavía no ha sido inicializado.');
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

    // Buscar el estado En Edición
    const estadoEdicion = this.estadosAprobacionPlan().find(
      (estado: any) =>
        estado.CodigoAbreviacion === 'ED'
    );

    if (!estadoEdicion) {
      throw new Error(
        'No se encontró el estado de aprobación En Edición.'
      );
    }

    // Convertir los identificadores de soportes a JSON
    const soporteDocumental = this.prepareIds2Stringify(
      this.idsDocumentosSoporte(),
      'SoporteDocumental'
    );

    // Construir el objeto
    const planEstudio = {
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

    console.log('Objeto que se enviará para crear el plan:', planEstudioBody);

    const respuesta: any = await firstValueFrom(
      this.planEstudiosService.post(
        'plan_estudio/',
        planEstudioBody
      )
    );

    const planCreado = respuesta?.Data;
    console.log(planCreado)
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

  private async cargarVistaEspaciosAcademicos(
    idProyecto: number,
    numeroSemestres: number,
    stepper: MatStepper
  ): Promise<void> {

    this.loading.set(true);

    try {
      await this.consultarEspaciosAcademicos(idProyecto);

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
        'No fue posible consultar los espacios académicos del proyecto seleccionado.'
      );

    } finally {
      this.loading.set(false);
    }
  }

  // ---------------------------------------------------------
  // CONSULTA DE ESPACIOS ACADÉMICOS
  // ---------------------------------------------------------

  private async consultarEspaciosAcademicos(
    idProyecto: number
  ): Promise<any[]> {
    try {
      const respuesta: any = await firstValueFrom(
        this.espaciosService.get(
          // `espacio-academico?query=proyecto_academico_id:${idProyecto}`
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

      return espaciosNormalizados;

    } catch (error) {
      console.error('Error consultando espacios académicos:', error);

      this.ListEspacios.set([]);
      this.dataEspaciosAcademicos.data = [];

      return [];
    }
  }

  // ---------------------------------------------------------
  // INICIALIZAR SEMESTRES
  // ---------------------------------------------------------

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
  }

  // ---------------------------------------------------------
  // IDENTIFICACIÓN DE ESPACIOS
  // ---------------------------------------------------------

  /**
   * Normaliza el identificador.
   *
   * Es importante que el ID que se utiliza para comparar
   * el catálogo sea exactamente el mismo que el de los
   * espacios almacenados en los semestres.
   */
  private obtenerIdEspacio(espacio: any): string {
    const id =
      espacio?._id ??
      espacio?.Id ??
      espacio?.id;

    return id !== null && id !== undefined
      ? String(id).trim()
      : '';
  }


  /**
   * Obtiene una clave para comparar espacios.
   * Si el registro no trae identificador, intenta utilizar
   * una combinación de atributos del espacio.
   */
  private obtenerClaveEspacio(espacio: any): string {
    const id = this.obtenerIdEspacio(espacio);

    if (id) {
      return `id:${id}`;
    }

    const codigo = espacio?.codigo ?? espacio?.codigo_abreviacion;

    if (codigo) {
      return `codigo:${String(codigo).trim()}`;
    }

    return [
      espacio?.nombre ?? '',
      espacio?.creditos ?? 0,
      espacio?.grupo ?? ''
    ].join('|');
  }

  // ---------------------------------------------------------
  // FILTRAR ESPACIOS DISPONIBLES
  // ---------------------------------------------------------

  /**
   * Reconstruye la tabla de disponibles desde el catálogo original.
   *
   * No se modifica ListEspacios.
   *
   * Una materia desaparece de disponibles si su clave está
   * presente en cualquiera de los semestres.
   */
  private actualizarEspaciosDisponibles(): void {
    const espaciosAsignados = new Set(
      this.dataSemestre.data
        .flat()
        .map(espacio => this.obtenerClaveEspacio(espacio))
    );

    const disponibles = this.ListEspacios().filter(
      espacio =>
        !espaciosAsignados.has(
          this.obtenerClaveEspacio(espacio)
        )
    );

    this.dataEspaciosAcademicos.data = disponibles;

    this.dataEspaciosAcademicos.filter = 
      this.dataEspaciosAcademicos.filter;

    this.dataEspaciosAcademicos.paginator?.firstPage();
  }

  // ---------------------------------------------------------
  // BUSCADOR
  // ---------------------------------------------------------

  aplicarFiltro(event: Event): void {
    const valor = (
      event.target as HTMLInputElement
    ).value;

    this.filtroEspacios.set(valor);

    this.dataEspaciosAcademicos.filter =
      valor.trim().toLowerCase();

    if (this.dataEspaciosAcademicos.paginator) {
      this.dataEspaciosAcademicos.paginator.firstPage();
    }
  }

  // ---------------------------------------------------------
  // AGREGAR ESPACIO A SEMESTRE
  // ---------------------------------------------------------

  aniadirASemestre(espacio: any): void {
    const numeroSemestre = this.punteroSemestrePlan();
    const semestresActuales = this.dataSemestre.data;

    if (!semestresActuales[numeroSemestre]) {
      return;
    }

    const clave = this.obtenerClaveEspacio(espacio);

    const yaExiste = semestresActuales.some(semestre =>
      semestre.some(
        item => this.obtenerClaveEspacio(item) === clave
      )
    );

    if (yaExiste) {
      this.popUpManager.showInfoToast(
        'Este espacio académico ya fue asignado a un semestre.'
      );
      return;
    }

    this.dataSemestre.data = semestresActuales.map(
      (semestre, indice) =>
        indice === numeroSemestre
          ? [...semestre, espacio]
          : [...semestre]
    );

    this.actualizarEspaciosDisponibles();
    this.actualizarTotales();
  }

  // ---------------------------------------------------------
  // REORDENAR ESPACIOS ACADÉMICOS
  // ---------------------------------------------------------

  reordenarEspacios(
    event: CdkDragDrop<any[]>,
    numeroSemestre: number
  ): void {

    if (event.previousIndex === event.currentIndex) {
      return;
    }

    const semestresActuales = this.dataSemestre.data;

    if (!semestresActuales[numeroSemestre]) {
      return;
    }

    const nuevosSemestres = semestresActuales.map(
      semestre => [...semestre]
    );

    const semestre = nuevosSemestres[numeroSemestre];

    moveItemInArray(
      semestre,
      event.previousIndex,
      event.currentIndex
    );

    this.dataSemestre.data = nuevosSemestres;

    this.actualizarTotales();
  }

  // ---------------------------------------------------------
  // RETIRAR ESPACIO DE UN SEMESTRE
  // ---------------------------------------------------------

  removeFromSemester(
    espacio: any,
    numeroSemestre: number
  ): void {

    const semestresActuales = this.dataSemestre.data;

    if (!semestresActuales[numeroSemestre]) {
      return;
    }

    const claveEspacio = this.obtenerClaveEspacio(espacio);

    const nuevosSemestres = semestresActuales.map(
      (semestre, indice) => {

        if (indice !== numeroSemestre) {
          return [...semestre];
        }

        return semestre.filter(
          item =>
            this.obtenerClaveEspacio(item) !== claveEspacio
        );
      }
    );

    this.dataSemestre.data = nuevosSemestres;

    // La materia vuelve a la tabla de disponibles.
    this.actualizarEspaciosDisponibles();

    this.actualizarTotales();
  }

  // ---------------------------------------------------------
  // LIMPIAR SEMESTRE
  // ---------------------------------------------------------

  limpiarSemestre(numeroSemestre: number): void {

    const semestresActuales = this.dataSemestre.data;

    if (!semestresActuales[numeroSemestre]) {
      return;
    }

    const nuevosSemestres = semestresActuales.map(
      (semestre, indice) => {

        if (indice === numeroSemestre) {
          return [];
        }

        return [...semestre];
      }
    );

    this.dataSemestre.data = nuevosSemestres;

    // Todas las materias del semestre limpiado
    // regresan a la tabla de disponibles.
    this.actualizarEspaciosDisponibles();

    this.actualizarTotales();
  }

  // ---------------------------------------------------------
  // TOTALES
  // ---------------------------------------------------------

  calcularTotal(semestre: any[]): any {
    const total = { ...this.formatototal };

    semestre.forEach(espacio => {
      this.camposTotales.forEach((campo: CampoTotal) => {
        total[campo] += Number(espacio[campo] ?? 0);
      });
    });

    return total;
  }

  private actualizarTotales(): void {

    const semestres = this.dataSemestre.data;

    const totalesPorSemestre = semestres.map(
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
      (total, semestre) => total + semestre.length,
      0
    );
  }

  // ---------------------------------------------------------
  // LIMPIAR FORMULARIO
  // ---------------------------------------------------------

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

  // ---------------------------------------------------------
  // CERRAR DIÁLOGO
  // ---------------------------------------------------------

  cancelar(): void {
    this.dialogRef.close(false);
  }

  // ---------------------------------------------------------
  // CONSTRUIR DISTRIBUCIÓN PARA EL PLAN
  // ---------------------------------------------------------

  obtenerDistribucionSemestres(): any {
    const resultado: any = {};

    this.dataSemestre.data.forEach((semestre, indiceSemestre) => {
      const nombreSemestre = `semestre_${indiceSemestre + 1}`;

      resultado[nombreSemestre] = {
        espacios_academicos: semestre.map(
          (espacio, indiceEspacio) => ({
            [`espacio_${indiceEspacio + 1}`]: {
              Id: this.obtenerIdEspacio(espacio),
              OrdenTabla: indiceEspacio + 1,
              EspaciosRequeridos: null
            }
          })
        )
      };
    });

    return resultado;
  }

  private construirResumenPlanEstudios(): any {
    // Obtener todas las materias asignadas a los semestres.
    const todosLosEspacios = this.dataSemestre.data.flat();
    // Calcular la suma de todos los campos.
    const total = this.calcularTotal(todosLosEspacios);
    // Contar los semestres que tienen al menos una materia.
    const numeroSemestres = this.dataSemestre.data.filter(
      semestre => semestre.length > 0
    ).length;

    return {
      nombre: 'TOTAL',
      creditos: total.creditos,
      htd: total.htd,
      htc: total.htc,
      hta: total.hta,
      OB: total.OB,
      OC: total.OC,
      EI: total.EI,
      EE: total.EE,
      CP: total.CP,
      ENFQ_TEO: total.ENFQ_TEO,
      ENFQ_PRAC: total.ENFQ_PRAC,
      ENFQ_TEOPRAC: total.ENFQ_TEOPRAC,
      numero_semestres: numeroSemestres
    };
  }

  private normalizarEspacio(espacio: any): any {
    const distribucion = espacio?.distribucion_horas ?? {};

    return {
      ...espacio,

      // Identificación
      Id: String(espacio?._id ?? espacio?.Id ?? ''),
      codigo: espacio?.codigo ?? '',
      codigo_abreviacion: espacio?.codigo_abreviacion ?? '',
      nombre: espacio?.nombre ?? 'Sin nombre',

      // Información académica
      creditos: Number(espacio?.creditos ?? 0),

      // Distribución de horas
      htd: Number(distribucion?.HTD ?? distribucion?.htd ?? 0),
      htc: Number(distribucion?.HTC ?? distribucion?.htc ?? 0),
      hta: Number(distribucion?.HTA ?? distribucion?.hta ?? 0),

      // Se conservan para compatibilidad con el cálculo anterior
      OB: Number(distribucion?.OB ?? 0),
      OC: Number(distribucion?.OC ?? 0),
      EI: Number(distribucion?.EI ?? 0),
      EE: Number(distribucion?.EE ?? 0),
      CP: Number(distribucion?.CP ?? 0),
      ENFQ_TEO: Number(distribucion?.ENFQ_TEO ?? 0),
      ENFQ_PRAC: Number(distribucion?.ENFQ_PRAC ?? 0),
      ENFQ_TEOPRAC: Number(distribucion?.ENFQ_TEOPRAC ?? 0)
    };
  }

  obtenerEspaciosRequeridos(espacio: any): string {
    const requeridos = espacio?.espacios_requeridos;

    if (!requeridos) {
      return 'Ninguno';
    }

    if (Array.isArray(requeridos)) {
      if (requeridos.length === 0) {
        return 'Ninguno';
      }

      return requeridos
        .map(item =>
          item?.nombre ??
          item?.Nombre ??
          item?.codigo ??
          item?.Id ??
          String(item)
        )
        .join(', ');
    }

    if (typeof requeridos === 'object') {
      return requeridos.requeridos ?? 'Ninguno';
    }

    return String(requeridos);
  }

  private construirActualizacionPlanEstudio(): any {
    const planCreado = this.planEstudioCreado();
    if (!planCreado?.Id) {
      throw new Error(
        'No existe un plan de estudios creado para actualizar.'
      );
    }
    // Distribución de materias por semestre.
    const distribucion = this.obtenerDistribucionSemestres();

    // Resumen de créditos, horas y tipos de materias.
    const resumen = this.construirResumenPlanEstudios();

    // Construir el cuerpo conservando los datos originales.
    const planActualizado = {
      ...planCreado,

      EspaciosSemestreDistribucion: JSON.stringify(distribucion),

      ResumenPlanEstudios: JSON.stringify(resumen),

      FechaModificacion: new Date().toISOString()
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

  
  async guardarDistribucionPlan(): Promise<void> {
    if (this.loading()) return;

    const planCreado = this.planEstudioCreado();

    // 1. Validar que exista el plan creado.
    if (!planCreado?.Id) {
      await this.popUpManager.showErrorAlert(
        'No se encontró el plan de estudios que se desea actualizar.'
      );
      return;
    }

    // 2. Validar que existan semestres inicializados.
    if (this.dataSemestre.data.length === 0) {
      await this.popUpManager.showErrorAlert(
        'No se ha inicializado la distribución de semestres.'
      );
      return;
    }

    // 3. Solicitar confirmación al usuario.
    const result = await this.popUpManager.showPopUpGeneric(
      this.translate.instant('plan_estudios.plan_estudios'),
      '¿Está seguro de guardar los espacios académicos asignados a los semestres?',
      MODALS.INFO,
      true
    );

    // Si cancela, no se realiza el PUT.
    if (!result.isConfirmed) return;

    // 4. Ejecutar actualización.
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

      // Actualizar el estado local.
      this.planEstudioCreado.set(planEstudioBody);

      // Confirmar operación.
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

}