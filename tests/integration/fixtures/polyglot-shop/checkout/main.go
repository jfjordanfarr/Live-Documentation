// Checkout asks the cart what is in it and the till to charge for it.
package main

import (
	"google.golang.org/grpc"

	pb "example.invalid/shop/genproto"
)

func checkout(conn *grpc.ClientConn) {
	cart := pb.NewCartServiceClient(conn)
	payment := pb.NewPaymentServiceClient(conn)
	_, _ = cart, payment
}
