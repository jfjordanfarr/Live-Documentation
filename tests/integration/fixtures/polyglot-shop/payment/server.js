// Answers for the payment.
const grpc = require("@grpc/grpc-js");

const server = new grpc.Server();
server.addService(shopProto.PaymentService.service, { charge: (call, done) => done(null, { transaction_id: "1" }) });
