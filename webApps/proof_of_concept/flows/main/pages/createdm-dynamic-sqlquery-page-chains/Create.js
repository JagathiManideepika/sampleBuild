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

  class Create extends ActionChain {

    async run(context, { event, originalEvent }) {
      const { $variables, $functions } = context;

      try {

        // 🔹 Step 1: Convert SQL → Base64
        $variables.base64DM = await $functions.buildDMBase64($variables.SqlQuery);

        const payload = `<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/"
                          xmlns:v2="http://xmlns.oracle.com/oxp/service/v2">
          <soapenv:Header/>
          <soapenv:Body>
            <v2:createObject>
              <v2:folderAbsolutePathURL>/Custom/Temp</v2:folderAbsolutePathURL>
              <v2:objectName>${$variables.ObjectName}</v2:objectName>
              <v2:objectType>xdm</v2:objectType>
              <v2:objectDescription>Temp data model for dynamic query</v2:objectDescription>
              <v2:objectData>${$variables.base64DM}</v2:objectData>
              <v2:userID>ProcureRite</v2:userID>
              <v2:password>#%PDSC@1$</v2:password>
            </v2:createObject>
          </soapenv:Body>
        </soapenv:Envelope>`;

        // 🔹 Step 2: Call SOAP Service (createObject)
        const response = await Actions.callRest(context, {
          endpoint: 'CreateDatamodel/postDataModel',
          body: payload,
        });

        if (!response.ok) {
 
            let errMsg =
              response.body?.detail ||
              response.body?.message ||
              (typeof response.body === 'string' ? response.body : null) ||
              response.statusText ||
              'API Error while creating supply plan';
 
            throw new Error(errMsg);
          }

        if (response.ok) {

          await Actions.fireNotificationEvent(context, {
            summary: 'Data Model Created',
            displayMode: 'transient',
            type: 'confirmation',
          });

          await Actions.resetVariables(context, {
            variables: [
    '$variables.ObjectName',
    '$variables.SqlQuery',
  ],
          });

          const datamodelClose = await Actions.callComponentMethod(context, {
            selector: '#Datamodel',
            method: 'close',
          });
        }
 

        

      } catch (error) {

        let errMessage =
          error?.message ||
          error?.body?.detail ||
          error?.body?.message ||
          (typeof error?.body === 'string' ? error.body : null) ||
          JSON.stringify(error);

        await Actions.fireNotificationEvent(context, {
          summary: 'errMessage',
          displayMode: 'persist',
          type: 'error',
        });

      }
    }
  }

  return Create;
});
