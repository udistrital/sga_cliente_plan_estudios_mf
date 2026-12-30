import { NgModule } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { AppRoutingModule } from './app-routing.module';
import { AppComponent } from './app.component';
import { CreacionPlanEstudiosComponent } from './components/creacion-plan-estudios/creacion-plan-estudios.component';
import { HTTP_INTERCEPTORS, HttpClient, provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { TranslateHttpLoader } from '@ngx-translate/http-loader';
import { environment } from 'src/environments/environment';
import { TranslateLoader, TranslateModule } from '@ngx-translate/core';
import { MatDialogModule } from '@angular/material/dialog';
import { MatStepperModule } from '@angular/material/stepper';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon'
import { MatTableModule } from '@angular/material/table'
import { MatSnackBarModule } from '@angular/material/snack-bar';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatRadioModule } from '@angular/material/radio';
import { DialogVerObservacionComponent } from './components/dialog-ver-observacion/dialog-ver-observacion.component';
import { PlanEstudiosService } from './services/plan_estudios.service';
import { SummaryPlanesEstudioComponent } from './components/summary-planes-estudio/summary-planes-estudio.component';
import { VisualizarDocumentoPlanComponent } from './components/visualizar-documento-plan/visualizar-documento-plan.component';
import { SafeURL } from './pipes/safeUrl.pipe';
import { DinamicFormGroupComponent } from './components/dinamic-form-group/dinamic-form-group.component';
import { EvaluarPlanEstudiosComponent } from './components/evaluar-plan-estudios/evaluar-plan-estudios.component';
import { RevisarPlanesEstudioComponent } from './components/revisar-planes-estudio/revisar-planes-estudio.component';
import { DialogoEvaluarComponent } from './components/dialogo-evaluar/dialogo-evaluar.component';
import { PaginaInicioComponent } from './components/creacion-plan-estudios/pagina-inicio/pagina-inicio.component';
import { CrearPlanesComponent } from './components/creacion-plan-estudios/pagina-inicio/crear-planes/crear-planes.component';
import { PrerrequisitosDialogComponent } from './components/creacion-plan-estudios/pagina-inicio/crear-planes/prerrequisitos-dialog/prerrequisitos-dialog.component';
import { VisualizarDocumentoDialogComponent } from './components/vistas_compartiadas/dialogs/visualizar-documento-dialog/visualizar-documento-dialog.component';
import { DragDropModule } from '@angular/cdk/drag-drop';
import { MatCheckboxModule } from '@angular/material/checkbox';
@NgModule({ declarations: [
        AppComponent,
        PaginaInicioComponent,
        CrearPlanesComponent,
        CreacionPlanEstudiosComponent,
        DialogVerObservacionComponent,
        PrerrequisitosDialogComponent,
        SummaryPlanesEstudioComponent,
        VisualizarDocumentoPlanComponent,
        SafeURL,
        DinamicFormGroupComponent,
        EvaluarPlanEstudiosComponent,
        RevisarPlanesEstudioComponent,
        DialogoEvaluarComponent,
        VisualizarDocumentoDialogComponent
    ],
    bootstrap: [AppComponent], imports: [BrowserModule,
        BrowserAnimationsModule,
        AppRoutingModule,
        FormsModule,
        ReactiveFormsModule,
        MatDialogModule,
        MatStepperModule,
        MatFormFieldModule,
        MatInputModule,
        MatCardModule,
        MatIconModule,
        MatTableModule,
        MatButtonModule,
        MatTooltipModule,
        MatSnackBarModule,
        MatProgressSpinnerModule,
        MatSelectModule,
        MatExpansionModule,
        MatPaginatorModule,
        DragDropModule,
        MatRadioModule,
        MatCheckboxModule,
        TranslateModule.forRoot({
            loader: {
                provide: TranslateLoader,
                useFactory: (createTranslateLoader),
                deps: [HttpClient]
            }
        })], providers: [
        PlanEstudiosService,
        provideHttpClient(withInterceptorsFromDi()),
    ] })
export class AppModule { }

export function createTranslateLoader(http: HttpClient) {
  return new TranslateHttpLoader(http, environment.apiUrl+'assets/i18n/', '.json');
}
