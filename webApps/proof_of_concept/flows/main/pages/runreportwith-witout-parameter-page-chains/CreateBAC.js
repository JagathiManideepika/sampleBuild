define([
  'vb/action/actionChain',
  'vb/action/actions',
  'vb/action/actionUtils',
], (
  ActionChain,
  Actions,
  ActionUtils
) => {
  'use strict';

  class CreateBAC extends ActionChain {

    async run(context, { event, originalEvent }) {
      const { $variables, $functions } = context;

      try {

        $variables.isLoading = true;

        $variables.base64DM = await $functions.buildDMBase64('sqlQuery');

        const DMpayload = `<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/"
                          xmlns:v2="http://xmlns.oracle.com/oxp/service/v2">
          <soapenv:Header/>
          <soapenv:Body>
            <v2:createObject>
              <v2:folderAbsolutePathURL>/Custom/Temp</v2:folderAbsolutePathURL>
              <v2:objectName>BIP_Datamodel</v2:objectName>
              <v2:objectType>xdm</v2:objectType>
              <v2:objectDescription>Temp data model for dynamic query</v2:objectDescription>
              <v2:objectData>${$variables.base64DM}</v2:objectData>
              <v2:userID>ProcureRite</v2:userID>
              <v2:password>#%PDSC@1$</v2:password>
            </v2:createObject>
          </soapenv:Body>
        </soapenv:Envelope>`;

        // create datamodel
        const DMresponse = await Actions.callRest(context, {
          endpoint: 'CreateDatamodel/postDataModel',
          body: DMpayload,
        });

        if (DMresponse.ok) {

          await Actions.fireNotificationEvent(context, {
            summary: 'Data Model Created',
            displayMode: 'transient',
            type: 'confirmation',
          });
        } else {

          let DMerrMsg =
            DMresponse.body?.detail ||
            DMresponse.body?.message ||
            (typeof DMresponse.body === 'string' ? DMresponse.body : null) ||
            DMresponse.statusText ||
            'API Error while creating Data Model';

          throw new Error(DMerrMsg);
        }

        $variables.base64Report = await $functions.buildReportBase64();

        const ReportPayload = `
<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/"
                  xmlns:v2="http://xmlns.oracle.com/oxp/service/v2">
  <soapenv:Header/>
  <soapenv:Body>
    <v2:createObject>
      <v2:folderAbsolutePathURL>/Custom/Temp</v2:folderAbsolutePathURL>
      <v2:objectName>BIP_Report</v2:objectName>
      <v2:objectType>xdo</v2:objectType>
      <v2:objectDescription>Temp data model for dynamic query</v2:objectDescription>
      <v2:objectData>${$variables.base64Report}</v2:objectData>
      <v2:userID>ProcureRite</v2:userID>
      <v2:password>#%PDSC@1$</v2:password>
    </v2:createObject>
  </soapenv:Body>
</soapenv:Envelope>
`;

        // Create Reprot
        const Reportresponse = await Actions.callRest(context, {
          endpoint: 'CreateDatamodel/postDataModel',
          body: ReportPayload,
        });

        if (Reportresponse.ok) {

          await Actions.fireNotificationEvent(context, {
            summary: 'Report Created',
            displayMode: 'transient',
            type: 'confirmation',
          });
        } else {
          let ReporterrMsg =
            Reportresponse.body?.detail ||
            Reportresponse.body?.message ||
            (typeof Reportresponse.body === 'string' ? DMresponse.body : null) ||
            Reportresponse.statusText ||
            'API Error while creating Report';

          throw new Error(ReporterrMsg);
        }

        // Run Report
        let paramXML = '';

        if ($variables.poHeaderId) {
          paramXML = `<pub:item>${$variables.poHeaderId}</pub:item>`;
        } else {
          paramXML = `<pub:item/>`;  
        }


        // Run Report Payload
        const RunReportPayload = `<soap:Envelope xmlns:soap="http://www.w3.org/2003/05/soap-envelope" xmlns:pub="http://xmlns.oracle.com/oxp/service/PublicReportService">
    <soap:Header/>
    <soap:Body>
        <pub:runReport>
            <pub:reportRequest>
                <pub:parameterNameValues>
                    <pub:item>
                        <pub:name>P_PO_HEADER_ID</pub:name>
                        <pub:values>
                            ${paramXML}
                        </pub:values>
                    </pub:item>
                </pub:parameterNameValues>
                <pub:reportAbsolutePath>/Custom/Temp/BIP_Report.xdo</pub:reportAbsolutePath>
                <pub:sizeOfDataChunkDownload>-1</pub:sizeOfDataChunkDownload>
            </pub:reportRequest>
        </pub:runReport>
    </soap:Body>
</soap:Envelope>`;

        $variables.isLoading = true;

        $variables.isLoading = true;

        // Run Report
        const RunReport = await Actions.callRest(context, {
          endpoint: 'CreateDatamodel/postRunReport',
          body: RunReportPayload,
          headers: {
            'Content-Type': 'application/soap+xml; charset=UTF-8',

          },
        });

        if (RunReport.ok) {

          let responseText = RunReport.body;

          if (typeof responseText !== 'string') {
            responseText = JSON.stringify(responseText);
          }

          let parser = new DOMParser();
          let xmlDoc = parser.parseFromString(responseText, "text/xml");

          let reportNode = [...xmlDoc.getElementsByTagName("*")]
            .find(n => n.localName === "reportBytes");

          if (!reportNode) {
            throw new Error("reportBytes not found in response");
          }

          $variables.isLoading = false;

          let base64Data = reportNode.textContent.trim();
          let decodedXML = atob(base64Data);

          let dataDoc = parser.parseFromString(decodedXML, "text/xml");

          let rows = [...dataDoc.getElementsByTagName("ROW")];

          if (rows.length === 0) {
            throw new Error("No data rows found");
          }

          $variables.isLoading = false;

          let tableData = rows.map(row => {
            let obj = {};
            [...row.children].forEach(col => {
              obj[col.tagName] = col.textContent;
            });
            return obj;
          });

          // store data
          $variables.reportData = tableData;

          // create columns
          let columns = Object.keys(tableData[0]).map(key => ({
            headerText: key,
            field: key
          }));

          $variables.columns = columns;

          // CREATE ADP
          const ArrayDataProvider = require('ojs/ojarraydataprovider');

          $variables.reporttabledata = new ArrayDataProvider(tableData, {
            keyAttributes: Object.keys(tableData[0])[0]
          });

          $variables.isLoading = false;

          await Actions.fireNotificationEvent(context, {
            summary: 'Run Report Success',
            type: 'confirmation',
            displayMode: 'transient',
          });
        } else {

          $variables.isLoading = false;

          let RunReporterrMsg = RunReport.body?.detail ||
            RunReport.body?.message ||
            (typeof RunReport.body === 'string' ? RunReport.body : null) ||
            RunReport.statusText ||
            'API Error while running Report';

          throw new Error(RunReporterrMsg);
        }

        // Delete DataModel
        const DeleteDMPayload = `<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:v2="http://xmlns.oracle.com/oxp/service/v2">
    <soapenv:Header/>
    <soapenv:Body>
        <v2:deleteObject>
            <v2:objectAbsolutePath>/Custom/Temp/BIP_Datamodel.xdm</v2:objectAbsolutePath>
            <v2:userID>ProcureRite</v2:userID>
            <v2:password>#%PDSC@1$</v2:password>
        </v2:deleteObject>
    </soapenv:Body>
</soapenv:Envelope>`;

        // Delete DM
        const DeleteDM = await Actions.callRest(context, {
          endpoint: 'CreateDatamodel/postDataModel',
          body: DeleteDMPayload,
        });

        if (DeleteDM.ok) {

          await Actions.fireNotificationEvent(context, {
            summary: 'Data Model Deleted',
            displayMode: 'transient',
            type: 'info',
          });
        } else {

          let DeleteDMerrMsg =
            DeleteDM.body?.detail ||
            DeleteDM.body?.message ||
            (typeof DeleteDM.body === 'string' ? DeleteDM.body : null) ||
            DeleteDM.statusText ||
            'API Error while Deleting Data Model';

          throw new Error(DeleteDMerrMsg);
        }

        const DeleteReportPayload = `<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:v2="http://xmlns.oracle.com/oxp/service/v2">
    <soapenv:Header/>
    <soapenv:Body>
        <v2:deleteObject>
            <v2:objectAbsolutePath>/Custom/Temp/BIP_Report.xdo</v2:objectAbsolutePath>
            <v2:userID>ProcureRite</v2:userID>
            <v2:password>#%PDSC@1$</v2:password>
        </v2:deleteObject>
    </soapenv:Body>
</soapenv:Envelope>`;

        // Delete Report
        const DeleteReport = await Actions.callRest(context, {
          endpoint: 'CreateDatamodel/postDataModel',
          body: DeleteReportPayload,
        });
        if (DeleteReport.ok) {

          await Actions.fireNotificationEvent(context, {
            summary: 'Report Deleted',
            displayMode: 'transient',
            type: 'info',
          });
        } else {

          let DeleteReporterrMsg =
            DeleteReport.body?.detail ||
            DeleteReport.body?.message ||
            (typeof DeleteReport.body === 'string' ? DeleteReport.body : null) ||
            DeleteReport.statusText ||
            'API Error while Deleting Data Model';

          throw new Error(DeleteReporterrMsg);
        }


      } catch (error) {


        let errMessage =
          error?.message ||
          error?.body?.detail ||
          error?.body?.message ||
          (typeof error?.body === 'string' ? error.body : null) ||
          JSON.stringify(error);

        await Actions.fireNotificationEvent(context, {
          summary: 'Error',
          displayMode: 'persist',
          type: 'error',
          message: errMessage,
        });

      }
    }
  }

  return CreateBAC;
});
