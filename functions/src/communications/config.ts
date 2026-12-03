import {defineString} from 'firebase-functions/params';
export const communicationsAutomationEnabled=defineString('COMMUNICATIONS_AUTOMATION_ENABLED',{default:'false'});
export const communicationsReplyEmailEnabled=defineString('COMMUNICATIONS_REPLY_EMAIL_ENABLED',{default:'false'});
export const communicationsReportEmailEnabled=defineString('COMMUNICATIONS_REPORT_EMAIL_ENABLED',{default:'false'});
