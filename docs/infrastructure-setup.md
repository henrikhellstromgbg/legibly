# Infrastructure setup and cutover record

Status2026-11-29: preparation underway. Production promotion and websiteDNScutover are NOT authorised. No nameservermigration, servicepurchase, subscriptioncancellation, paidplanupgrade or livebillingactivation.

## Before state (recorded before configuration changes)

- GitHub: https://github.com/henrikhellstromgbg/legibly, PUBLIC, defaultbranchmain. Currentlocalworkbranchfeat/toolkit-launch at47758fc (includes priorlocalmilestonecommits); remotesunchanged. PreserveunrelatedCLAUDE.md/next-env.d.ts/research/draftfiles.
- VercelauthenticatedCLIv50.32.3, existingteamhenrikhellstromgbgs-projects (team_vQjjKcBLXUG8w59wwNUe6rJt), existingprojectlegibly (prj_TbRsLvng8vNXbj4DetXZtiCdh33D). ActiveexistingProplan. No duplicateprojectneeded. No local.vercel linkagebeforethissetup.
- ExistingproductionURL: https://legibly-eight.vercel.app. Frameworknextjs, rootdirectorynull(projectroot), Node24.x, defaultframeworkbuild/installcommands, GitHubrepoabove, productionbranchmain. Fluidenabled, regioniad1, standardelasticbuild4cores/8GB. DeploymentprotectionVercelAuthall_except_custom_domains; retainit. No bypassconfiguredattimeofread. Environmentvaluesnotprinted/copied; names/scopeinventory followsafterinspection.
- BothdomainsauthoritativeNSns01.one.com/ns02.one.com. Publicwebsiteapex/wwwA46.30.211.38 TTL600; no publicAAAA/CNAMEobserved. HTTPshowsone.comparking, HTTPSincorrectone.comcertificate. one.comregistrationisnotsoleevidence: authoritativequeriesandSOAconfirmDNSprovider.
- Existingemailmustbepreserved: apexnullMX0. onbothdomains; legibly.se sendMX10feedback-smtp.eu-west-1.amazonses.com, sendTXT SPFv=spf1include:amazonses.com~all, resend._domainkeypublicDKIM. Publiclookupisnotacompletezonebackup. docs/dns-before-state.json holdsqueries; providerzoneinventory/exportisbeinginspectedseparately.
- ExistinglocalenvironmentNAMESONLY: GOOGLE_PSI_API_KEY,RESEND_API_KEY,SCANNER_URL. SCANNER_URL islegacyunusedandmustnotreviveoldservice. No secretvaluesstoredinthisdocument.

## Rollback prepared before changes

Do notresetzones. Ifauthorisedcutoverlaterfails, restoreonlyeachchangedwebsiteRRsetfromtheexactbeforetable: apex/wwwA46.30.211.38 withoriginalTTL; removeonlynewconflictingA/CNAME/AAAAaddedbythischange. PreserveallMX/SPF/DKIM/DMARC/CAA/unrelatedsubdomains/NS. RemoveanewverificationTXTonlyifownedbythischangeandnotneeded. Beforemakingtheseeditsre-exportproviderzoneandlogeachoperation.

IfVercelpromotionfails, restorepreviousproductiondeployment usingitsrecordedID/URLafterverifyingcurrentCLIrollbackhelp; do notdeleteproject/repo/domainregistrations. Featurebranchpushes/previewdeploymentsmustnotpromotemain. Restoreprojectsettingsonlyfromthefilteredbeforestate, neveroverwriteunrelatedsettings/secrets. DomainownershipattachmentandDNSareseparate; VercelDNScommandsdonotmodifyone.com. Emailrollbackisnormally“nochange”; compareallprovideremailrecordswithbeforestateafteranycutover.

## Exact cutover changes

Pendingactualproject/domainconfigurationresponses; neverfillwithgenericA/CNAMEexamples. Addapex/wwwtotheexistingprojectonlyafterrecordingbeforestate. WebsiteDNSeditsremainpendingfinalproductionapproval. VerificationTXTcanbeprepared/appliedifnonconflictingandneeded, withproviderbeforestatepreserved.

| Domain | Name | Type | Existing | Proposed | TTL | Reason | Rollback | Status |
|---|---|---|---|---|---|---|---|---|
|legibly.se|@|A|46.30.211.38|AwaitactualVercelresponse|600current|HostSwedishsite|46.30.211.38|Notapplied|
|legibly.se|www|A|46.30.211.38|AwaitactualVercelresponse|600current|www→apexpermanentredirect|46.30.211.38|Notapplied|
|legibly.eu|@|A|46.30.211.38|AwaitactualVercelresponse|600current|HostEnglishsite|46.30.211.38|Notapplied|
|legibly.eu|www|A|46.30.211.38|AwaitactualVercelresponse|600current|www→apexpermanentredirect|46.30.211.38|Notapplied|

## Hosted scanner boundary

CurrentcodehasdurablelocalSQLite/worker/isolationcomponents, notaprovisionedhostedservice. getStoreexplicitlyrejectsephemeralVercelstorage. BrowserproductionexecutionrequiresisolatedremoteCDP+public-onlypinnedegress. VerceldeploymentalonemustNOTclaimhostedscannerworks. KeepwebonVercel; inspectexistingpersistentworkerresourcesbeforeaddinganything. Ifnoneexists, prepareonepersistenthostforthecurrenttrustedAPI/SQLite/workerplusisolatedbrowser/gatewayfromsamerepo. Noautomaticpaidresourcecreation. No longcrawlinsideanunsupportedrequest orper-process-onlyhostedquotas.

## Costs and release gates

ExistingteamProplanalreadyactive; no newplanupgrade. Currentofficialpriceobservationsandactualsettingswillberecordedafterverification. Externalpersistentworker/datastoragecostunknownuntilaspecificexistinghostorapprovedserviceisidentified. Previewprotectionretainedandrobotsnoindex. Finalcutoverrequiresverifiedpreview, exactDNSrecords, TLS, host/language/canonicalchecks, workingisolatedhostedscan/usefulfailure, preservedemailandreviewabledeploymentID. Technicalgatesremain; commercialresearch/salesvalidationisnotareleasegate.
